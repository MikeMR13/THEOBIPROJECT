-- Lector: lista de capítulos sin evaluar RLS fila por fila.
-- Replica exactamente private.chapter_readable() (la política «chapters read» + «chapters read team»),
-- pero calcula una sola vez por obra in_team() y el acceso de la obra, y una vez por volumen volume_open().
-- Antes: ~2.1 s de media por apertura del lector (seq scan de TODOS los capítulos del sitio con 2 funciones por fila).
-- Ficha (series) y volúmenes siguen igual, con su RLS normal.
drop function if exists public.reader_chapters(text);
create function public.reader_chapters(p_slug text)
returns table (id uuid, num int, vol numeric, title text, section_type text, volume_id uuid,
               status text, publish_at timestamptz, content_warnings text[], teaser text, teaser_on boolean, updated_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with g as materialized (  -- una vez por obra
    select s.id, s.team_id, private.in_team(s.team_id) as staff,
           (s.published and s.archived_at is null
             and private.access_ok(s.team_id, s.access, s.access_min_price, s.access_until)) as s_ok
    from public.series s where s.slug = p_slug
  ),
  v as materialized (  -- una vez por volumen (sin «materialized» Postgres lo repite por capítulo: 61 ms en vez de 10)
    select v.id, v.num,
           (v.deleted_at is null and v.status = 'published'
             and (v.published_at is null or v.published_at <= now())
             and private.volume_open(v.id)) as v_ok
    from public.volumes v join g on g.id = v.series_id
  )
  select ch.id, ch.num, ch.vol, ch.title, ch.section_type, ch.volume_id,
         ch.status::text, ch.publish_at, ch.content_warnings, ch.teaser, ch.teaser_on, ch.updated_at
  from public.chapters ch
  join g on g.id = ch.series_id
  left join lateral (
    select vv.v_ok from v vv
    where vv.id = ch.volume_id or (ch.volume_id is null and vv.num = ch.vol)
    order by (vv.id = ch.volume_id) desc limit 1
  ) vx on true
  where ch.deleted_at is null
    and (g.staff or (
          g.s_ok
      and ch.status::text = 'published'
      and (ch.publish_at is null or ch.publish_at <= now())
      and coalesce(vx.v_ok, false)
      and private.access_ok(g.team_id, ch.access, ch.access_min_price, ch.access_until)))
  order by ch.num;
$$;
revoke all on function public.reader_chapters(text) from public;
grant execute on function public.reader_chapters(text) to anon, authenticated;

-- reading_progress tiene dos índices únicos idénticos (pkey y user_series_key): cada guardado de progreso escribe en ambos.
drop index if exists public.reading_progress_user_series_key;  -- es índice suelto, no constraint: se puede borrar; el upsert usa la pkey (user_id, series_id)
-- calendario del lector: schedule se filtra por series_id + at y solo hay índice por at.
create index if not exists schedule_series_at_idx on public.schedule (series_id, at);
