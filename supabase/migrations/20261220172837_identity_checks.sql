-- A "Verified" tick on a coach's profile: a Practice admin has checked the practice is real and
-- run by who it says. The coach asks for it from their profile, saying how we can check (their
-- website, social accounts, a register entry); an admin looks and decides. No ID documents.

-- One row per practice. The coach never writes it directly: only through the functions below.
create table public.identity_checks (
  workspace_id uuid primary key references public.workspaces on delete cascade,
  -- unverified → pending (the coach asked) → verified or rejected (an admin looked).
  status text not null default 'unverified' check (status in ('unverified', 'pending', 'verified', 'rejected')),
  evidence text check (char_length(evidence) <= 1000),
  requested_at timestamptz,
  -- The practice name the admin checked. Renaming the practice takes the tick away.
  checked_name text,
  reviewed_by uuid references auth.users on delete set null,
  reviewed_at timestamptz,
  review_note text check (char_length(review_note) <= 500),
  check (status <> 'verified' or (reviewed_at is not null and checked_name is not null))
);
create index identity_checks_pending on public.identity_checks (requested_at) where status = 'pending';
create index identity_checks_reviewed_by on public.identity_checks (reviewed_by);

alter table public.identity_checks enable row level security;
create policy "members read" on public.identity_checks for select using (public.is_member(workspace_id));

-- Every admin decision, kept even if the practice is renamed or asks again.
create table public.identity_reviews (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces on delete cascade,
  practice text not null,
  decision text not null check (decision in ('verified', 'rejected', 'unverified')),
  note text,
  reviewed_by uuid references auth.users on delete set null,
  reviewed_at timestamptz not null default now()
);
create index identity_reviews_workspace on public.identity_reviews (workspace_id);
create index identity_reviews_reviewed_by on public.identity_reviews (reviewed_by);
alter table public.identity_reviews enable row level security;
-- No policies: written only through admin_review_identity().

-- The coach asks for a check (or asks again after a rejection), saying how we can check.
create or replace function public.request_identity_check(p_workspace uuid, p_evidence text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  ev text := nullif(left(trim(coalesce(p_evidence, '')), 1000), '');
begin
  if not public.is_owner(p_workspace) then
    raise exception 'only the owner can ask for this' using errcode = '42501';
  end if;
  if ev is null then
    raise exception 'say how we can check' using errcode = '22023';
  end if;
  if exists (select 1 from public.identity_checks where workspace_id = p_workspace and status = 'verified') then
    raise exception 'already verified' using errcode = '22023';
  end if;
  insert into public.identity_checks (workspace_id, status, evidence, requested_at)
  values (p_workspace, 'pending', ev, now())
  on conflict (workspace_id) do update set
    status = 'pending', evidence = ev, requested_at = now(),
    checked_name = null, reviewed_by = null, reviewed_at = null, review_note = null;
end $$;

-- The coach withdraws a request that hasn't been looked at yet.
create or replace function public.withdraw_identity_check(p_workspace uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner(p_workspace) then
    raise exception 'only the owner can do this' using errcode = '42501';
  end if;
  update public.identity_checks set status = 'unverified', requested_at = null
  where workspace_id = p_workspace and status = 'pending';
end $$;

-- Requests first (oldest first), then decisions from the last 90 days. With what an admin needs:
-- who owns the practice, what they told us, and how many of their qualifications we've verified.
create or replace function public.admin_identity_checks()
returns table (
  workspace_id uuid, practice text, handle text, owner_name text, owner_email text, joined_at timestamptz,
  evidence text, verified_qualifications integer, links jsonb, status text, requested_at timestamptz,
  reviewed_at timestamptz, reviewer text, review_note text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_platform_admin();
  return query
    select c.workspace_id, w.name, w.handle::text, op.full_name, ou.email::text, w.created_at,
      c.evidence,
      (select count(*)::integer from public.qualifications q where q.workspace_id = w.id and q.status = 'verified'),
      coalesce(w.links, '[]'::jsonb), c.status, c.requested_at, c.reviewed_at,
      coalesce(rp.full_name, ru.email::text), c.review_note
    from public.identity_checks c
    join public.workspaces w on w.id = c.workspace_id
    left join lateral (
      select m.user_id from public.workspace_members m
      where m.workspace_id = w.id and m.role = 'owner' order by m.created_at limit 1
    ) o on true
    left join auth.users ou on ou.id = o.user_id
    left join public.profiles op on op.id = o.user_id
    left join auth.users ru on ru.id = c.reviewed_by
    left join public.profiles rp on rp.id = c.reviewed_by
    where c.status = 'pending' or c.reviewed_at > now() - interval '90 days'
    order by (c.status <> 'pending'), c.requested_at, c.reviewed_at desc
    limit 200;
end $$;

-- An admin's decision: verified, rejected (with a note for the coach), or unverified to take it back.
create or replace function public.admin_review_identity(p_workspace uuid, p_decision text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  w public.workspaces;
  note text := nullif(left(trim(coalesce(p_note, '')), 500), '');
begin
  perform public.require_platform_admin();
  if p_decision not in ('verified', 'rejected', 'unverified') then
    raise exception 'unknown decision' using errcode = '22023';
  end if;
  select * into w from public.workspaces where id = p_workspace;
  if w.id is null then raise exception 'practice not found' using errcode = 'P0002'; end if;
  if p_decision = 'rejected' and note is null then
    raise exception 'add a note so the coach knows what to do' using errcode = '22023';
  end if;

  insert into public.identity_checks (workspace_id) values (p_workspace) on conflict do nothing;
  update public.identity_checks set
    status = p_decision,
    checked_name = case when p_decision = 'verified' then w.name end,
    reviewed_by = case when p_decision = 'unverified' then null else auth.uid() end,
    reviewed_at = case when p_decision = 'unverified' then null else now() end,
    review_note = case when p_decision = 'unverified' then null else note end,
    requested_at = case when p_decision = 'unverified' then null else requested_at end
  where workspace_id = p_workspace;

  insert into public.identity_reviews (workspace_id, practice, decision, note, reviewed_by)
  values (p_workspace, w.name, p_decision, note, auth.uid());
end $$;

-- Renaming the practice takes the tick away: what was checked was the old name.
create or replace function public.reset_identity_on_rename() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.name is distinct from old.name then
    update public.identity_checks set status = 'unverified', checked_name = null, reviewed_by = null,
      reviewed_at = null, review_note = null, requested_at = null
    where workspace_id = new.id and status = 'verified';
  end if;
  return new;
end $$;
create trigger workspaces_reset_identity after update of name on public.workspaces
  for each row execute function public.reset_identity_on_rename();

revoke execute on function public.request_identity_check(uuid, text), public.withdraw_identity_check(uuid),
  public.admin_identity_checks(), public.admin_review_identity(uuid, text, text) from public, anon;
grant execute on function public.request_identity_check(uuid, text), public.withdraw_identity_check(uuid),
  public.admin_identity_checks(), public.admin_review_identity(uuid, text, text) to authenticated;
revoke execute on function public.reset_identity_on_rename() from public, anon, authenticated;

-- The public profile says whether the practice is verified, and since when. Nothing else about it.
create or replace function public.get_public_profile(p_handle text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', w.name, 'handle', w.handle, 'logo_url', w.logo_url, 'headline', w.headline,
    'bio', w.bio, 'location', w.location, 'specialisms', w.specialisms, 'links', w.links,
    'booking_url', w.booking_url, 'currency', w.currency,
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
