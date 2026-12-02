-- Página del equipo unificada (Estudio › Página del equipo).
-- 1) Un solo borrador: el diseño (design) y la identidad (profile: nombre, dirección, bio, logo, portada,
--    idiomas, redes, zona horaria, aniversario) se guardan juntos y se publican con un solo botón.
-- 2) Se eliminan los controles duplicados:
--    · «Secciones visibles» (settings.show_*) → el ojo de «Secciones y orden» (design.hidden). Los show_* se
--      siguen escribiendo, sincronizados con design.hidden, porque team_public_members respeta show_members
--      para no exponer integrantes cuando la sección está oculta.
--    · teams.settings.featured_works (una obra) → design.featured (hasta 3)
--    · teams.color y design.accent quedan sincronizados (el acento publicado es el color del equipo).
-- Idempotente: se puede ejecutar más de una vez.

alter table public.team_design_drafts add column if not exists profile jsonb;
alter table public.team_design_drafts drop constraint if exists team_design_drafts_profile_size;
alter table public.team_design_drafts add constraint team_design_drafts_profile_size check (profile is null or (jsonb_typeof(profile) = 'object' and pg_column_size(profile) < 12000));

-- ---------- migración de los ajustes duplicados ----------
create or replace function private.fold_legacy_team_design(p_design jsonb, p_settings jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare d jsonb := case when jsonb_typeof(p_design) = 'object' then p_design else '{}'::jsonb end;
        s jsonb := coalesce(p_settings, '{}'::jsonb);
        h jsonb := case when jsonb_typeof(d->'hidden') = 'array' then d->'hidden' else '[]'::jsonb end;
        m record;
begin
  for m in select * from (values ('show_featured', 'featured'), ('show_stats', 'stats'), ('show_works', 'works'), ('show_members', 'members')) v(k, sec) loop
    if s->m.k = 'false'::jsonb and not h ? m.sec then h := h || to_jsonb(m.sec); end if;
  end loop;
  d := jsonb_set(d, '{hidden}', h);
  if coalesce(jsonb_array_length(case when jsonb_typeof(d->'featured') = 'array' then d->'featured' end), 0) = 0
     and coalesce(s->>'featured_works', '') ~ '^[\w-]{1,80}$' then
    d := jsonb_set(d, '{featured}', jsonb_build_array(s->>'featured_works'));
  end if;
  return d;
end $$;

create or replace function private.sync_team_sections(p_settings jsonb, p_design jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select (coalesce(p_settings, '{}'::jsonb) - 'featured_works') || jsonb_build_object(
    'show_featured', not coalesce(p_design->'hidden', '[]'::jsonb) ? 'featured',
    'show_stats', not coalesce(p_design->'hidden', '[]'::jsonb) ? 'stats',
    'show_works', not coalesce(p_design->'hidden', '[]'::jsonb) ? 'works',
    'show_members', not coalesce(p_design->'hidden', '[]'::jsonb) ? 'members') $$;

alter table public.teams disable trigger teams_log;
update public.team_design_drafts dr set design = private.fold_legacy_team_design(dr.design, t.settings)
  from public.teams t where t.id = dr.team_id and t.settings ?| array['show_featured', 'show_stats', 'show_works', 'show_members', 'featured_works'];
update public.teams set design = private.fold_legacy_team_design(design, settings)
  where settings ?| array['show_featured', 'show_stats', 'show_works', 'show_members', 'featured_works'];
update public.teams set settings = private.sync_team_sections(settings, design)
  where settings is distinct from private.sync_team_sections(settings, design);
-- El acento publicado pasa a ser el color del equipo.
update public.teams set color = lower(design->>'accent')
  where coalesce(design->>'accent', '') ~ '^#[0-9a-fA-F]{6}$' and color is distinct from lower(design->>'accent');
alter table public.teams enable trigger teams_log;

-- ---------- guardar borrador (diseño + identidad) ----------
create or replace function public.team_page_save(p_team uuid, p_design jsonb, p_profile jsonb default null) returns timestamptz language plpgsql security definer set search_path = '' as $$
declare t timestamptz := now();
begin
  if not private.team_can(p_team, 'profile') then raise exception 'forbidden' using hint = 'Tu rol no permite personalizar la página del equipo'; end if;
  if jsonb_typeof(p_design) <> 'object' or pg_column_size(p_design) >= 20000 then raise exception 'design_invalid'; end if;
  if p_profile is not null and (jsonb_typeof(p_profile) <> 'object' or pg_column_size(p_profile) >= 12000) then raise exception 'profile_invalid'; end if;
  insert into public.team_design_drafts (team_id, design, profile, updated_by, updated_at) values (p_team, p_design, p_profile, auth.uid(), t)
    on conflict (team_id) do update set design = excluded.design, profile = excluded.profile, updated_by = excluded.updated_by, updated_at = t;
  return t;
end $$;

-- ---------- publicar: aplica identidad y diseño en una sola operación ----------
create or replace function public.team_design_publish(p_team uuid) returns void language plpgsql security definer set search_path = '' as $$
declare d jsonb; p jsonb; tm public.teams; s jsonb; k text; v text; v_langs text[]; ac text;
begin
  if not private.team_can(p_team, 'profile') then raise exception 'forbidden'; end if;
  select design, profile into d, p from public.team_design_drafts where team_id = p_team;
  if d is null then raise exception 'no_draft' using hint = 'No hay cambios en borrador'; end if;
  select * into tm from public.teams where id = p_team for update;
  s := private.sync_team_sections(tm.settings, d);
  ac := case when coalesce(d->>'accent', '') ~ '^#[0-9a-fA-F]{6}$' then lower(d->>'accent') else tm.color end;
  if p is not null then
    if char_length(btrim(coalesce(p->>'name', ''))) not between 2 and 80 then raise exception 'name_invalid' using hint = 'El nombre del equipo debe tener de 2 a 80 caracteres'; end if;
    if coalesce(p->>'slug', '') !~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$' then raise exception 'slug_invalid' using hint = 'La dirección debe tener de 3 a 40 caracteres: minúsculas, números y guiones'; end if;
    if p->>'slug' <> tm.slug and exists (select 1 from public.teams where slug = p->>'slug' and id <> p_team) then raise exception 'slug_taken' using hint = 'Esa dirección ya la usa otro equipo'; end if;
    if char_length(coalesce(p->>'bio', '')) > 600 then raise exception 'bio_invalid' using hint = 'La presentación admite hasta 600 caracteres'; end if;
    if char_length(coalesce(p->>'anniversary_msg', '')) > 200 then raise exception 'anniv_invalid' using hint = 'El mensaje de aniversario admite hasta 200 caracteres'; end if;
    if coalesce(p->>'anniversary', '') <> '' and p->>'anniversary' !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'anniv_invalid' using hint = 'Fecha de aniversario no válida'; end if;
    -- Solo imágenes del propio equipo (o las que ya tenía).
    foreach k in array array['avatar_path', 'banner_path'] loop
      v := p->>k;
      if v is not null and v <> coalesce(case k when 'avatar_path' then tm.avatar_path else tm.banner_path end, '') and v !~ ('^' || p_team::text || '/profile/[\w.-]{1,120}$') then
        raise exception 'image_invalid' using hint = 'Imagen no válida';
      end if;
    end loop;
    select coalesce(array_agg(x order by x), '{}') into v_langs from (select distinct jsonb_array_elements_text(case when jsonb_typeof(p->'langs') = 'array' then p->'langs' else '[]'::jsonb end) x) q where x in ('ja', 'ko', 'zh', 'en');
    foreach k in array array['website', 'patreon', 'kofi', 'discord', 'twitter'] loop
      v := btrim(coalesce(p->'links'->>k, ''));
      if v <> '' and (v !~ '^https://[^\s"''<>]+$' or char_length(v) > 300) then raise exception 'link_invalid' using hint = 'Los enlaces deben empezar con https://'; end if;
      s := case when v = '' then s - k else jsonb_set(s, array[k], to_jsonb(v)) end;
    end loop;
    s := s || jsonb_build_object('show_team_logo', coalesce((p->>'show_team_logo')::boolean, true), 'show_reader_logo', coalesce((p->>'show_reader_logo')::boolean, true));
    if coalesce(p->>'timezone', '') ~ '^[A-Za-z_]+(/[A-Za-z_+-]+){0,2}$' and char_length(p->>'timezone') <= 64 then s := jsonb_set(s, '{timezone}', to_jsonb(p->>'timezone')); end if;
    -- SEO y tarjetas del equipo (el cliente ya lo limpia con cleanSeo; aquí solo se acota).
    if jsonb_typeof(p->'seo') = 'object' then
      if pg_column_size(p->'seo') >= 2048 or char_length(coalesce(p->'seo'->>'title', '')) > 70 or char_length(coalesce(p->'seo'->>'description', '')) > 170
         or char_length(coalesce(p->'seo'->>'socialTitle', '')) > 90 or char_length(coalesce(p->'seo'->>'socialDescription', '')) > 200 then
        raise exception 'seo_invalid' using hint = 'Revisa los textos de SEO del equipo';
      end if;
      s := jsonb_set(s, '{seo}', p->'seo');
    end if;
    update public.teams set name = btrim(p->>'name'), slug = p->>'slug', bio = nullif(btrim(coalesce(p->>'bio', '')), ''), langs = v_langs,
      avatar_path = p->>'avatar_path', banner_path = p->>'banner_path',
      anniversary = nullif(p->>'anniversary', '')::date, anniversary_msg = nullif(btrim(coalesce(p->>'anniversary_msg', '')), ''),
      settings = s, color = ac, design = d
      where id = p_team;
  else
    update public.teams set design = d, color = ac, settings = s where id = p_team;
  end if;
  update public.team_design_drafts set profile = null where team_id = p_team;
  insert into public.team_design_versions (team_id, design, created_by) values (p_team, d, auth.uid());
  delete from public.team_design_versions where team_id = p_team and id not in (select id from public.team_design_versions where team_id = p_team order by created_at desc, id desc limit 10);
  perform private.log(p_team, 'edicion', 'Publicó la página del equipo', '{}', null);
end $$;

-- Restaurar una versión no toca la identidad en borrador.
create or replace function public.team_design_restore(p_version bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v public.team_design_versions;
begin
  select * into v from public.team_design_versions where id = p_version;
  if v.id is null then raise exception 'not_found'; end if;
  if not private.team_can(v.team_id, 'profile') then raise exception 'forbidden'; end if;
  insert into public.team_design_drafts (team_id, design, updated_by, updated_at) values (v.team_id, v.design, auth.uid(), now())
    on conflict (team_id) do update set design = excluded.design, updated_by = excluded.updated_by, updated_at = now();
  return v.design;
end $$;

-- Vista previa compartida: diseño e identidad del borrador (sin datos privados).
create or replace function public.team_page_preview(p_slug text, p_token uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('design', d.design, 'profile', d.profile - array['anniversary', 'anniversary_msg', 'timezone', 'seo'])
  from public.team_design_drafts d join public.teams t on t.id = d.team_id where t.slug = p_slug and d.token = p_token $$;

revoke all on function public.team_page_save(uuid, jsonb, jsonb), public.team_design_publish(uuid), public.team_design_restore(bigint) from public, anon;
grant execute on function public.team_page_save(uuid, jsonb, jsonb), public.team_design_publish(uuid), public.team_design_restore(bigint) to authenticated;
revoke all on function public.team_page_preview(text, uuid) from public;
grant execute on function public.team_page_preview(text, uuid) to anon, authenticated;
revoke all on function private.fold_legacy_team_design(jsonb, jsonb), private.sync_team_sections(jsonb, jsonb) from public, anon, authenticated;
