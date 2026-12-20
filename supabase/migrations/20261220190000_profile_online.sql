-- "Online" is its own setting now, shown with its own icon, and Location is a real place picked
-- from a search. Coaches used to write "Bristol and online" into Location: those start switched on.
alter table public.workspaces add column offers_online boolean not null default false;
update public.workspaces set offers_online = true where location ilike '%online%' or 'online' ilike any (specialisms);
-- ...and lose the word from Location ("Bristol and online" → "Bristol") and an "Online" tag.
update public.workspaces set
  location = nullif(btrim(regexp_replace(coalesce(location, ''), '(\s*(,|&|\+|/|\yand\y|\yor\y))?\s*\yonline\y(\s+only\y)?', '', 'gi'), ' ,&+/'), ''),
  specialisms = array(select t from unnest(specialisms) t where lower(t) <> 'online')
where offers_online;

-- The public profile says whether the practice coaches online.
create or replace function public.get_public_profile(p_handle text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', w.name, 'handle', w.handle, 'logo_url', w.logo_url, 'headline', w.headline,
    'bio', w.bio, 'location', w.location, 'specialisms', w.specialisms, 'links', w.links,
    'booking_url', w.booking_url, 'currency', w.currency, 'online', w.offers_online,
    'verified_at', (select c.reviewed_at from public.identity_checks c
      where c.workspace_id = w.id and c.status = 'verified' and c.checked_name = w.name),
    'theme', jsonb_build_object(
      'accent', w.profile_accent, 'background', w.profile_background,
      'button_shape', w.profile_button_shape, 'button_fill', w.profile_button_fill, 'font', w.profile_font),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object('name', s.name, 'description', s.description,
        'price_pence', s.price_pence, 'billing_interval', s.billing_interval) order by s.position)
        from public.services s where s.workspace_id = w.id and s.published), '[]'::jsonb),
    'qualifications', coalesce((
      select jsonb_agg(jsonb_build_object('title', q.title, 'awarding_body', q.awarding_body, 'year', q.year,
        'register_url', q.register_url, 'verified', q.status = 'verified',
        'verified_method', case when q.status = 'verified' then q.verified_method end,
        'verified_at', case when q.status = 'verified' then q.reviewed_at end) order by q.position)
        from public.qualifications q where q.workspace_id = w.id and q.published), '[]'::jsonb),
    'form', (
      select jsonb_build_object('title', f.title, 'intro', f.intro, 'fields', f.fields,
        'success_message', f.success_message)
        from public.intake_forms f where f.workspace_id = w.id and f.published)
  )
  from public.workspaces w
  where w.handle = lower(p_handle) and w.profile_published;
$$;
