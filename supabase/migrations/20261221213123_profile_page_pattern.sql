-- The page behind the profile card: plain, dots or a grid, like the cover's styles. Replaces the dots on/off setting.
alter table public.workspaces add column profile_page_pattern text not null default 'plain'
  check (profile_page_pattern in ('plain', 'dots', 'grid'));
update public.workspaces set profile_page_pattern = 'dots' where profile_page_dots;

-- The public profile's theme includes it.
create or replace function public.get_public_profile(p_handle text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', w.name, 'handle', w.handle, 'logo_url', w.logo_url, 'headline', w.headline,
    'bio', w.bio, 'location', w.location, 'specialisms', w.specialisms, 'links', w.links,
    'booking_url', w.booking_url, 'currency', w.currency, 'online', w.offers_online, 'socials', w.socials, 'accepting_clients', w.accepting_clients,
    'verified_at', (select c.reviewed_at from public.identity_checks c
      where c.workspace_id = w.id and c.status = 'verified' and c.checked_name = w.name),
    'theme', jsonb_build_object(
      'accent', w.profile_accent, 'background', w.profile_background,
      'button_shape', w.profile_button_shape, 'button_fill', w.profile_button_fill, 'font', w.profile_font,
      'cover_url', w.profile_cover_url, 'page_color', w.profile_page_color, 'page_pattern', w.profile_page_pattern),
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

alter table public.workspaces drop column profile_page_dots;
