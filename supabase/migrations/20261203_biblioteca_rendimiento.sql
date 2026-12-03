-- Mi biblioteca: capítulos y lecturas en una sola llamada cada uno.
-- La RLS de chapters (chapter_readable / in_team) se evaluaba fila por fila y la
-- lista se pedía en páginas de 250 con OFFSET (5 viajes para 1,219 capítulos).
-- Estas funciones copian la misma regla de visibilidad que private.chapter_readable
-- y que public.reader_chapters, pero calculan in_team y el acceso una vez por obra
-- y volume_open una vez por volumen. Solo para usuarios con sesión.
-- Devuelven un solo valor JSON: no les afecta el límite de filas de la API (max-rows)
-- y no hace falta paginar. No cambian ninguna tabla ni política. Reversión al final.

create or replace function public.library_chapters(p_series_ids uuid[])
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.series_id, x.num), '[]'::jsonb) from (
  with g as materialized (
    select s.id, s.team_id, private.in_team(s.team_id) as staff,
           (s.published and s.archived_at is null
             and private.access_ok(s.team_id, s.access, s.access_min_price, s.access_until)) as s_ok
    from public.series s
    where s.id = any(p_series_ids[1:1000]) and auth.uid() is not null
  ),
  v as materialized (
    select v.id, v.num, v.series_id,
           (v.deleted_at is null and v.status = 'published'
             and (v.published_at is null or v.published_at <= now())
             and private.volume_open(v.id)) as v_ok
    from public.volumes v join g on g.id = v.series_id
  )
  select ch.id, ch.num, ch.title, ch.section_type, ch.vol, ch.volume_id, ch.series_id,
         ch.publish_at, ch.status::text
  from public.chapters ch
  join g on g.id = ch.series_id
  left join lateral (
    select vv.v_ok from v vv
    where vv.id = ch.volume_id or (ch.volume_id is null and vv.series_id = ch.series_id and vv.num = ch.vol)
    order by (vv.id = ch.volume_id) desc, vv.v_ok desc limit 1
  ) vx on true
  where ch.deleted_at is null and ch.status::text = 'published'
    and (g.staff or (g.s_ok and (ch.publish_at is null or ch.publish_at <= now())
         and coalesce(vx.v_ok, false)
         and private.access_ok(g.team_id, ch.access, ch.access_min_price, ch.access_until)))
  ) x;
$$;

-- Lecturas propias con la obra de cada capítulo, sin el embed chapters!inner
-- (que evaluaba la RLS de chapters por cada capítulo leído).
create or replace function public.library_read_chapters()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.chapter_id), '[]'::jsonb) from (
  with r as materialized (
    select rc.chapter_id, rc.read_at, ch.series_id, ch.volume_id, ch.vol, ch.status::text as st,
           ch.publish_at, ch.access, ch.access_min_price, ch.access_until
    from public.read_chapters rc
    join public.chapters ch on ch.id = rc.chapter_id
    where rc.user_id = auth.uid() and ch.deleted_at is null
  ),
  g as materialized (
    select s.id, s.team_id, private.in_team(s.team_id) as staff,
           (s.published and s.archived_at is null
             and private.access_ok(s.team_id, s.access, s.access_min_price, s.access_until)) as s_ok
    from public.series s where s.id in (select distinct r.series_id from r)
  ),
  v as materialized (
    select v.id, v.num, v.series_id,
           (v.deleted_at is null and v.status = 'published'
             and (v.published_at is null or v.published_at <= now())
             and private.volume_open(v.id)) as v_ok
    from public.volumes v join g on g.id = v.series_id
  )
  select r.chapter_id, r.read_at, r.series_id
  from r
  join g on g.id = r.series_id
  left join lateral (
    select vv.v_ok from v vv
    where vv.id = r.volume_id or (r.volume_id is null and vv.series_id = r.series_id and vv.num = r.vol)
    order by (vv.id = r.volume_id) desc, vv.v_ok desc limit 1
  ) vx on true
  where g.staff or (g.s_ok and r.st = 'published'
        and (r.publish_at is null or r.publish_at <= now())
        and coalesce(vx.v_ok, false)
        and private.access_ok(g.team_id, r.access, r.access_min_price, r.access_until))
  ) x;
$$;

revoke all on function public.library_chapters(uuid[]) from public, anon;
revoke all on function public.library_read_chapters() from public, anon;
grant execute on function public.library_chapters(uuid[]) to authenticated;
grant execute on function public.library_read_chapters() to authenticated;

-- Reversión:
-- drop function if exists public.library_chapters(uuid[]);
-- drop function if exists public.library_read_chapters();
