-- Créditos compartidos, fase 3: los datos de la obra también son del equipo colaborador.
-- Requiere 20261202_collaboration_reinvite.sql y 20261202_collaboration_notify_leave.sql.
--   * series_stats / series_feedback: el equipo con colaboración ACTIVA puede ver las
--     estadísticas y valoraciones de la obra compartida (antes: forbidden).
--   * team_views: las lecturas del Resumen del Estudio suman también las obras en
--     colaboración activa del equipo.
-- El resto de cada función se conserva tal cual.

CREATE OR REPLACE FUNCTION public.series_feedback(p_series uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare tm uuid;
begin
  select team_id into tm from public.series where id = p_series;
  if tm is null or not (private.team_can(tm, 'view') or private.collab_team(p_series)) then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'avg', (select round(avg(score)::numeric, 2) from public.series_ratings where series_id = p_series),
    'n', (select count(*) from public.series_ratings where series_id = p_series),
    'month', (select count(*) from public.series_ratings where series_id = p_series and updated_at > now() - interval '30 days'),
    'dist', (select jsonb_agg(coalesce(c, 0) order by v) from generate_series(1, 5) v left join (select score, count(*) c from public.series_ratings where series_id = p_series group by score) x on x.score = v),
    'reviews_n', (select count(*) from public.series_reviews where series_id = p_series),
    'reviews', coalesce((select jsonb_agg(r) from (select p.username, left(rv.body, 400) body, rv.updated_at at, sr.score from public.series_reviews rv left join public.profiles p on p.id = rv.user_id left join public.series_ratings sr on sr.series_id = rv.series_id and sr.user_id = rv.user_id where rv.series_id = p_series order by rv.updated_at desc limit 5) r), '[]'::jsonb),
    'ranks', coalesce((select jsonb_agg(jsonb_build_object('list', list, 'period', period, 'pos', pos, 'prev', prev_pos) order by pos) from public.rankings where series_id = p_series and period in ('semana', 'historico') and pos <= 100), '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.series_stats(p_series uuid, p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d int := least(greatest(coalesce(p_days, 30), 1), 365); since date := current_date - (least(greatest(coalesce(p_days, 30), 1), 365) - 1);
begin
  if not (private.in_team((select team_id from public.series where id = p_series)) or private.collab_team(p_series)) then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'days', d,
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', g::date, 'n', coalesce(x.n, 0)) order by g)
      from generate_series(since, current_date, interval '1 day') g
      left join (select v.day, sum(v.n) n from public.chapter_views v join public.chapters c on c.id = v.chapter_id where c.series_id = p_series and v.day >= since group by v.day) x on x.day = g::date), '[]'),
    'followers', (select count(*) from public.follows where series_id = p_series),
    'chapters', coalesce((select jsonb_agg(r order by r.vol, r.num) from (
      select c.id, c.num, c.vol, c.title, c.section_type, c.publish_at, c.lint_count,
        coalesce((select sum(n) from public.chapter_views v where v.chapter_id = c.id and v.day >= since), 0) views,
        coalesce((select sum(n) from public.chapter_views v where v.chapter_id = c.id), 0) views_total,
        (select count(*) from public.read_chapters rc where rc.chapter_id = c.id) finished,
        (select count(*) from public.reading_progress rp where rp.chapter_id = c.id and coalesce(rp.pct, 0) < 0.97) here,
        (select count(*) from public.comments m where m.chapter_id = c.id) comments,
        (select count(*) from public.reactions x where x.chapter_id = c.id) reactions,
        (select count(*) from public.reports p where p.chapter_id = c.id and p.status = 'open') reports
      from public.chapters c where c.series_id = p_series and c.status = 'published' and c.deleted_at is null) r), '[]'));
end $function$;

CREATE OR REPLACE FUNCTION public.team_views(p_team uuid, p_days integer DEFAULT 14)
 RETURNS TABLE(day date, n bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d int := least(greatest(coalesce(p_days, 14), 1), 90);
begin
  if not private.in_team(p_team) then raise exception 'forbidden'; end if;
  return query select g::date, coalesce(sum(v.n), 0)::bigint
    from generate_series(current_date - (d - 1), current_date, interval '1 day') g
    left join public.chapter_views v on v.day = g::date and v.chapter_id in (
      select c.id from public.chapters c join public.series s on s.id = c.series_id where s.team_id = p_team
      union
      select c.id from public.chapters c join public.collaborations k on k.series_id = c.series_id
      where k.invited_team = p_team and k.status = 'active')
    group by g order by g;
end $function$;
