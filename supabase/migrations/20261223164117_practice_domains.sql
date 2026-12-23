-- A coach's own domain for their public profile, part of Pro. One per practice.
create table public.practice_domains (
  workspace_id uuid primary key references public.workspaces on delete cascade,
  -- Without "www.", which forwards to it.
  domain text not null unique check (domain = lower(domain) and length(domain) <= 253 and domain ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$' and domain !~ '^www\.'),
  -- A TXT record they have to add as well, when the domain already pointed at Practice before they asked for it.
  proof text,
  -- When its DNS was first found to be right. Only then does it show the profile.
  live_at timestamptz,
  created_at timestamptz not null default now()
);

-- Written only by server code, which checks the domain first. Members can see it.
alter table public.practice_domains enable row level security;
create policy "members read" on public.practice_domains for select using (public.is_member(workspace_id));
revoke insert, update, delete on public.practice_domains from anon, authenticated;

-- Whose profile a domain shows, for a visitor. `on` is false once Pro has ended: it forwards to ourpractice.co then.
create function public.domain_profile(p_domain text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('handle', w.handle, 'on', exists (select 1 from public.practice_plans pp
    where pp.workspace_id = w.id and pp.status in ('active', 'trialing', 'past_due')))
  from public.practice_domains d join public.workspaces w on w.id = d.workspace_id
  where d.domain = lower(p_domain) and d.live_at is not null;
$$;

-- The domain a published profile is on, so its other addresses can point search engines there.
create function public.profile_domain(p_handle text) returns text
language sql stable security definer set search_path = '' as $$
  select d.domain
  from public.practice_domains d
  join public.workspaces w on w.id = d.workspace_id
  join public.practice_plans pp on pp.workspace_id = w.id and pp.status in ('active', 'trialing', 'past_due')
  where w.handle = lower(p_handle) and w.profile_published and d.live_at is not null;
$$;

-- The bank that issued the card on file, when Stripe says.
alter table public.practice_plans add column card_issuer text;
