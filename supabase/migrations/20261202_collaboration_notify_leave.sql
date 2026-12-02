-- Créditos compartidos, fase 2: avisos y salida del equipo invitado.
-- Requiere 20261202_collaboration_reinvite.sql.
--
-- 1) El equipo invitado puede salir de una colaboración aceptada (active -> declined).
--    Se reutiliza 'declined' para que el remitente pueda volver a invitar después.
-- 2) Avisos en la campana (public.notifications) para cada cambio de estado:
--      nueva invitación / reinvitación -> equipo invitado
--      aceptada / rechazada / el invitado salió -> equipo remitente
--      revocada o retirada por el remitente -> equipo invitado
--    Destinatarios: integrantes con permiso de edición (propietario, admin, traductor,
--    editor o permiso 'edit' explícito), sin incluir a quien hizo el cambio. Máximo 20.

DROP POLICY IF EXISTS "collab decide" ON public.collaborations;
CREATE POLICY "collab decide"
ON public.collaborations FOR UPDATE TO authenticated
USING (
  status IN ('pending', 'active')
  AND private.team_role_of(invited_team) IS NOT NULL
  AND private.can_edit_team(invited_team)
)
WITH CHECK (
  status IN ('active', 'declined')
  AND private.team_role_of(invited_team) IS NOT NULL
  AND private.can_edit_team(invited_team)
);

CREATE OR REPLACE FUNCTION private.collab_team_editors(p_team uuid, p_actor uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT m.user_id
  FROM public.team_members m
  LEFT JOIN public.team_roles r ON r.id = m.role_id
  WHERE m.team_id = p_team
    AND m.user_id IS DISTINCT FROM p_actor
    AND (
      m.role IN ('owner', 'admin')
      OR COALESCE((m.overrides->>'edit')::boolean, (r.perms->>'edit')::boolean, m.role IN ('translator', 'editor'))
    )
  LIMIT 20
$function$;

CREATE OR REPLACE FUNCTION private.notify_collaboration()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_title text;
  v_slug text;
  v_published boolean;
  v_inviter text;
  v_invited text;
  v_target uuid;
  v_body text;
  v_href text;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NULL;
  END IF;

  SELECT coalesce(s.short, s.title), s.slug, s.published IS TRUE
    INTO v_title, v_slug, v_published
  FROM public.series s WHERE s.id = NEW.series_id;
  SELECT t.name INTO v_inviter FROM public.teams t WHERE t.id = NEW.inviter_team;
  SELECT t.name INTO v_invited FROM public.teams t WHERE t.id = NEW.invited_team;
  v_title := '«' || left(coalesce(v_title, 'una obra'), 90) || '»';

  IF NEW.status = 'pending' THEN
    v_target := NEW.invited_team;
    v_body := coalesce(v_inviter, 'Un equipo') || ' te invita a colaborar en ' || v_title
      || CASE WHEN TG_OP = 'UPDATE' THEN ' (nueva invitación)' ELSE '' END;
    v_href := '/estudio/obras';
  ELSIF NEW.status = 'active' AND OLD.status = 'pending' THEN
    v_target := NEW.inviter_team;
    v_body := coalesce(v_invited, 'El equipo invitado') || ' aceptó colaborar en ' || v_title;
    v_href := CASE WHEN v_published AND v_slug IS NOT NULL THEN '/serie/' || v_slug ELSE '/estudio/obras' END;
  ELSIF NEW.status = 'declined' AND OLD.status = 'pending' THEN
    v_target := NEW.inviter_team;
    v_body := coalesce(v_invited, 'El equipo invitado') || ' rechazó la invitación a colaborar en ' || v_title;
    v_href := '/estudio/obras';
  ELSIF NEW.status = 'declined' AND OLD.status = 'active' THEN
    v_target := NEW.inviter_team;
    v_body := coalesce(v_invited, 'El equipo invitado') || ' dejó de colaborar en ' || v_title;
    v_href := '/estudio/obras';
  ELSIF NEW.status = 'revoked' AND OLD.status IN ('pending', 'active') THEN
    v_target := NEW.invited_team;
    v_body := coalesce(v_inviter, 'El equipo dueño') || CASE WHEN OLD.status = 'active'
      THEN ' retiró la colaboración en ' ELSE ' canceló la invitación a colaborar en ' END || v_title;
    v_href := '/estudio/obras';
  ELSE
    RETURN NULL;
  END IF;

  INSERT INTO public.notifications (user_id, kind, body, link)
  SELECT u, 'colaboracion', v_body,
    jsonb_build_object('href', v_href, 'series', NEW.series_id, 'collaboration', NEW.id, 'status', NEW.status)
  FROM private.collab_team_editors(v_target, auth.uid()) u;

  RETURN NULL;
END
$function$;

DROP TRIGGER IF EXISTS collaborations_notify ON public.collaborations;
CREATE TRIGGER collaborations_notify
AFTER INSERT OR UPDATE OF status ON public.collaborations
FOR EACH ROW EXECUTE FUNCTION private.notify_collaboration();

REVOKE ALL ON FUNCTION private.notify_collaboration() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.collab_team_editors(uuid, uuid) FROM PUBLIC, anon, authenticated;
