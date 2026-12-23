-- What each practice pays Practice. The first two active clients are free; after that it's a monthly
-- Stripe subscription, one seat per extra active client (prices: apps/app/src/lib/plan.ts).
-- No row, or a status that isn't live, means the free plan.
create table public.practice_plans (
  workspace_id uuid primary key references public.workspaces on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  -- Stripe's own word for it: active, past_due, canceled, unpaid…
  status text,
  -- Paid seats Stripe is billing for.
  seats integer not null default 0 check (seats >= 0),
  -- Paid seats the coach asked to hold, filled or not. Billed for this many, or more if they have more clients.
  reserved integer not null default 0 check (reserved >= 0),
  period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  card_brand text,
  card_last4 text,
  -- The card form in use, so opening it twice can't start two subscriptions.
  checkout_session_id text,
  updated_at timestamptz not null default now()
);
create trigger practice_plans_touch before update on public.practice_plans
  for each row execute function public.touch_updated_at();

-- Written only by server code, from what Stripe says. Members can see it.
alter table public.practice_plans enable row level security;
create policy "members read" on public.practice_plans for select using (public.is_member(workspace_id));
revoke insert, update, delete on public.practice_plans from anon, authenticated;

-- The free limit, kept here so every way of making a client active respects it: the form, a CSV,
-- an enquiry, or the API directly. Clients who are already active are never touched.
create function public.enforce_client_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'active' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'active' and old.workspace_id = new.workspace_id then return new; end if;
  -- One at a time per practice, so two at once can't both take the last free place.
  perform 1 from public.workspaces where id = new.workspace_id for no key update;
  if exists (select 1 from public.practice_plans where workspace_id = new.workspace_id and status in ('active', 'trialing', 'past_due')) then
    return new;
  end if;
  if (select count(*) from public.clients where workspace_id = new.workspace_id and status = 'active') >= 2 then
    raise exception using errcode = 'PT402', message = 'The free plan covers 2 active clients.';
  end if;
  return new;
end $$;
revoke execute on function public.enforce_client_limit() from public, anon, authenticated;
create trigger clients_limit before insert or update of status, workspace_id on public.clients
  for each row execute function public.enforce_client_limit();

-- "Powered by Practice" under the public profile. Practices on Pro (a running plan) can hide it; when
-- Pro ends it shows again, whatever they chose.
alter table public.workspaces add column profile_powered_by boolean not null default true;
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
      'powered_by', w.profile_powered_by or not exists (select 1 from public.practice_plans pp
        where pp.workspace_id = w.id and pp.status in ('active', 'trialing', 'past_due'))),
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
