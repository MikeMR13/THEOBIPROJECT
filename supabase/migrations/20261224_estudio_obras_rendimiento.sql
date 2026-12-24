-- Estudio (Resumen y Obras): capítulos y volúmenes del grupo en una sola llamada.
-- Antes se pedían de 250 en 250, una página tras otra, y la RLS de chapters se
-- evaluaba fila por fila sobre todos los capítulos del grupo en cada página
-- (8 viajes y unos 3.5 s para 1,772 capítulos).
-- Un miembro del grupo ya ve todas esas filas por RLS («chapters read team» y
-- «volumes read» usan private.in_team). Aquí se comprueba ese mismo permiso una
-- sola vez. Quien no pertenece al grupo recibe un error, nunca una lista vacía.
-- No devuelve el texto de los capítulos ni cambia tablas o políticas.

create or replace function public.studio_team_content(p_team uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or p_team is null or not coalesce(private.in_team(p_team), false) then
    raise exception 'forbidden_studio_team_content' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'chapters', (
      select coalesce(jsonb_agg(to_jsonb(x) order by x.id), '[]'::jsonb) from (
        select c.id, c.num, c.title, c.status, c.publish_at, c.updated_at, c.series_id,
               c.vol, c.review_status, c.stage, c.assigned_to
        from public.chapters c
        join public.series s on s.id = c.series_id
        where s.team_id = p_team and s.archived_at is null and c.deleted_at is null
      ) x),
    'volumes', (
      select coalesce(jsonb_agg(to_jsonb(y) order by y.id), '[]'::jsonb) from (
        select v.id, v.series_id, v.deleted_at
        from public.volumes v
        join public.series s on s.id = v.series_id
        where s.team_id = p_team and s.archived_at is null
      ) y)
  );
end;
$$;

revoke all on function public.studio_team_content(uuid) from public, anon;
grant execute on function public.studio_team_content(uuid) to authenticated;

-- Reversión (el Estudio vuelve solo a las consultas anteriores):
-- drop function if exists public.studio_team_content(uuid);
