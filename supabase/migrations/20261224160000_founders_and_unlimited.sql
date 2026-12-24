-- Two things Practice's admins can give a practice, from the Admin page:
-- founder: they were here early. A thank-you badge, nothing more.
-- unlimited: every client and everything in Pro, free for good. For testers, and people who help spread the word.
alter table public.workspaces
  add column founder boolean not null default false,
  add column unlimited boolean not null default false;

-- Owners can update their practice, but not these: a change from the app is quietly undone, as it is for extra seats.
create or replace function public.keep_bonus_free_clients() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.bonus_free_clients := 0; new.founder := false; new.unlimited := false;
    else
      new.bonus_free_clients := old.bonus_free_clients; new.founder := old.founder; new.unlimited := old.unlimited;
    end if;
  end if;
  return new;
end $$;
create or replace trigger workspaces_keep_bonus before insert or update of bonus_free_clients, founder, unlimited on public.workspaces
  for each row execute function public.keep_bonus_free_clients();

-- Whether a practice has Pro: it's paying for it, or it was given everything. The app's copy is hasPro() in lib/plan.ts.
create function public.practice_has_pro(p_workspace uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspaces w where w.id = p_workspace and w.unlimited)
    or exists (select 1 from public.practice_plans pp where pp.workspace_id = p_workspace and pp.status in ('active', 'trialing', 'past_due'));
$$;
-- Only for the functions below, which run as its owner.
revoke execute on function public.practice_has_pro(uuid) from public, anon, authenticated;

-- Everywhere the database checks for Pro.
create or replace function public.enforce_client_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  free integer;
begin
  if new.status <> 'active' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'active' and old.workspace_id = new.workspace_id then return new; end if;
  -- One at a time per practice, so two at once can't both take the last free place.
  select 2 + w.bonus_free_clients into free from public.workspaces w where w.id = new.workspace_id for no key update;
  if public.practice_has_pro(new.workspace_id) then return new; end if;
  if (select count(*) from public.clients where workspace_id = new.workspace_id and status = 'active') >= free then
    raise exception using errcode = 'PT402', message = 'The free plan covers ' || free || ' active clients.';
  end if;
  return new;
end $$;

create or replace function public.domain_profile(p_domain text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('handle', w.handle, 'on', public.practice_has_pro(w.id))
  from public.practice_domains d join public.workspaces w on w.id = d.workspace_id
  where d.domain = lower(p_domain) and d.live_at is not null;
$$;

create or replace function public.profile_domain(p_handle text) returns text
language sql stable security definer set search_path = '' as $$
  select d.domain
  from public.practice_domains d
  join public.workspaces w on w.id = d.workspace_id
  where w.handle = lower(p_handle) and w.profile_published and d.live_at is not null and public.practice_has_pro(w.id);
$$;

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
      'cover_url', w.profile_cover_url, 'page_color', w.profile_page_color, 'page_pattern', w.profile_page_pattern,
      'powered_by', w.profile_powered_by or not public.practice_has_pro(w.id)),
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

-- Admin: gives a practice either of them, or takes it back.
create function public.admin_set_perks(p_workspace uuid, p_founder boolean, p_unlimited boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_platform_admin();
  update public.workspaces set founder = coalesce(p_founder, founder), unlimited = coalesce(p_unlimited, unlimited) where id = p_workspace;
  if not found then raise exception 'practice not found' using errcode = 'P0002'; end if;
end $$;
revoke execute on function public.admin_set_perks(uuid, boolean, boolean) from public, anon;
grant execute on function public.admin_set_perks(uuid, boolean, boolean) to authenticated;

-- The accounts list, now with both.
drop function public.admin_accounts();
create function public.admin_accounts()
returns table (user_id uuid, email text, name text, practice text, handle text, clients bigint, signed_up_at timestamptz, last_sign_in_at timestamptz,
               workspace_id uuid, active_clients bigint, extra_seats integer, paid_seats integer, founder boolean, unlimited boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_platform_admin();
  return query
    select u.id, u.email::text, p.full_name, ws.name, ws.handle::text,
      (select count(*) from public.clients c where c.workspace_id = ws.id),
      u.created_at, u.last_sign_in_at, ws.id,
      (select count(*) from public.clients c where c.workspace_id = ws.id and c.status = 'active'),
      ws.bonus_free_clients,
      (select pp.seats from public.practice_plans pp where pp.workspace_id = ws.id and pp.status in ('active', 'trialing', 'past_due')),
      ws.founder, ws.unlimited
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join lateral (
      select w.id, w.name, w.handle, w.bonus_free_clients, w.founder, w.unlimited from public.workspace_members m
      join public.workspaces w on w.id = m.workspace_id
      where m.user_id = u.id order by m.created_at limit 1
    ) ws on true
    order by u.created_at desc;
end $$;
revoke execute on function public.admin_accounts() from public, anon;
grant execute on function public.admin_accounts() to authenticated;
