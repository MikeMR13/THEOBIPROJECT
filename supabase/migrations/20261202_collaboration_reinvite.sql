-- Créditos compartidos: permitir volver a invitar a un equipo tras revocar o rechazar.
-- Problema: UNIQUE (series_id, invited_team) conserva la fila 'revoked'/'declined'
-- y ninguna política permitía regresarla a 'pending', así que el INSERT fallaba (23505).
-- Solución: RPC atómica que crea la invitación o reactiva la fila cerrada.
-- Reglas:
--   * Solo integrantes con permiso de edición del equipo dueño de la obra (igual que revocar).
--   * No se puede invitar al propio equipo ni a un equipo inexistente.
--   * 'pending' y 'active' no se duplican ni se reinician.
-- No cambia SELECT, decide, revoke, collab_team ni los créditos públicos.

CREATE OR REPLACE FUNCTION public.invite_series_collaboration(p_series_id uuid, p_invited_team uuid)
RETURNS TABLE(id bigint, status text, reinvited boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_owner uuid;
  v_previous text;
  v_row public.collaborations%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Inicia sesión para invitar equipos' USING ERRCODE = '42501';
  END IF;

  v_owner := private.series_team(p_series_id);
  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'La obra no existe' USING ERRCODE = 'P0002';
  END IF;
  IF private.team_role_of(v_owner) IS NULL OR NOT private.can_edit_team(v_owner) THEN
    RAISE EXCEPTION 'No tienes permiso para invitar equipos a esta obra' USING ERRCODE = '42501';
  END IF;
  IF p_invited_team IS NULL OR p_invited_team = v_owner THEN
    RAISE EXCEPTION 'No puedes invitar a tu propio equipo' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.teams t WHERE t.id = p_invited_team) THEN
    RAISE EXCEPTION 'El equipo invitado no existe' USING ERRCODE = 'P0002';
  END IF;

  -- Bloquea la fila existente (si hay) para evitar carreras entre dos clics.
  SELECT c.status INTO v_previous
  FROM public.collaborations c
  WHERE c.series_id = p_series_id AND c.invited_team = p_invited_team
  FOR UPDATE;

  IF v_previous IN ('pending', 'active') THEN
    RAISE EXCEPTION 'COLLAB_EXISTS:%', v_previous USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.collaborations AS c (series_id, inviter_team, invited_team, status)
  VALUES (p_series_id, v_owner, p_invited_team, 'pending')
  ON CONFLICT (series_id, invited_team) DO UPDATE
    SET status = 'pending', inviter_team = EXCLUDED.inviter_team, created_at = now()
    WHERE c.status IN ('revoked', 'declined')
  RETURNING c.* INTO v_row;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'COLLAB_EXISTS:pending' USING ERRCODE = '23505';
  END IF;

  RETURN QUERY SELECT v_row.id, v_row.status, (v_previous IS NOT NULL);
END
$function$;

REVOKE ALL ON FUNCTION public.invite_series_collaboration(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.invite_series_collaboration(uuid, uuid) TO authenticated;

-- Higiene: anon nunca debe poder insertar (RLS ya lo bloqueaba).
REVOKE INSERT ON public.collaborations FROM anon;

-- El equipo invitado debe poder leer la ficha (título, portada) de la obra mientras la
-- invitación esté pendiente o activa, aunque la obra aún no esté publicada.
-- Sin esto, el Estudio del invitado mostraba invitaciones sin título y la lista
-- "Colaboraciones" fallaba al leer series.slug de una fila nula.
CREATE OR REPLACE FUNCTION private.collab_invited_visible(s uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.collaborations c
    JOIN public.team_members m ON m.team_id = c.invited_team AND m.user_id = auth.uid()
    WHERE c.series_id = s
      AND c.status IN ('pending', 'active')
  )
$function$;

DROP POLICY IF EXISTS "series read invited collaborator" ON public.series;
CREATE POLICY "series read invited collaborator"
ON public.series FOR SELECT TO authenticated
USING (private.collab_invited_visible(id));
