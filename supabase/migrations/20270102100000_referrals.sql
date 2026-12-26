-- Coaches who bring other coaches to Practice. Their link is the website with their profile address on the end
-- (?ref=jesscarter), and once enough of the coaches who signed up with it have paid, they get money off their next bill.
-- How many, and how much: apps/app/src/lib/referrals.ts.

-- 1. Who brought whom. Kept from the referrer, who only ever sees how many: see referral_counts().
create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.workspaces on delete cascade,
  -- A coach can only be referred once. If they delete their account, what they counted towards still stands.
  user_id uuid unique references auth.users on delete set null,
  created_at timestamptz not null default now(),
  -- When they first paid Practice something.
  paid_at timestamptz
);
create index referrals_referrer on public.referrals (referrer_id);
alter table public.referrals enable row level security;
revoke all on public.referrals from anon, authenticated;

-- 2. What they've earned: the first reward, the second and so on, so none can be given twice.
create table public.referral_rewards (
  workspace_id uuid not null references public.workspaces on delete cascade,
  number integer not null check (number > 0),
  pence integer not null check (pence > 0),
  earned_at timestamptz not null default now(),
  -- When Stripe was told to take it off their next bill. Until they're on Pro there isn't one.
  applied_at timestamptz,
  primary key (workspace_id, number)
);
alter table public.referral_rewards enable row level security;
create policy "members read" on public.referral_rewards for select using (public.is_member(workspace_id));
revoke insert, update, delete on public.referral_rewards from anon, authenticated;

-- 3. What Stripe has left to take off their bills, copied from there like the rest of the row.
alter table public.practice_plans add column credit_pence integer not null default 0 check (credit_pence >= 0);

-- 4. Links they've already shared keep working when they change their profile address, unless someone else has it now.
create table public.past_handles (
  handle text primary key,
  workspace_id uuid not null references public.workspaces on delete cascade,
  changed_at timestamptz not null default now()
);
create index past_handles_workspace on public.past_handles (workspace_id);
alter table public.past_handles enable row level security;
revoke all on public.past_handles from anon, authenticated;

create function public.keep_past_handle() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.past_handles (handle, workspace_id) values (lower(old.handle::text), old.id)
    on conflict (handle) do update set workspace_id = excluded.workspace_id, changed_at = now();
  return new;
end $$;
revoke execute on function public.keep_past_handle() from public, anon, authenticated;
create trigger workspaces_keep_past_handle after update of handle on public.workspaces
  for each row when (old.handle is distinct from new.handle) execute function public.keep_past_handle();

-- 5. Someone who's just made their account says whose link they came from. The first one counts. It does nothing for an
-- account that isn't new or already has a practice, or for an address nobody has, and doesn't say which.
create function public.claim_referral(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  code text := lower(trim(p_code));
  referrer uuid;
begin
  if not exists (select 1 from auth.users u where u.id = auth.uid() and u.created_at > now() - interval '1 day')
    or exists (select 1 from public.workspace_members m where m.user_id = auth.uid()) then
    return;
  end if;
  select w.id into referrer from public.workspaces w where lower(w.handle::text) = code;
  if referrer is null then select h.workspace_id into referrer from public.past_handles h where h.handle = code; end if;
  if referrer is null then return; end if;
  insert into public.referrals (referrer_id, user_id) values (referrer, auth.uid()) on conflict (user_id) do nothing;
end $$;
revoke execute on function public.claim_referral(text) from public, anon;
grant execute on function public.claim_referral(text) to authenticated;

-- 6. How it's going, for the practice that shared the link. Only ever numbers.
create function public.referral_counts(p_workspace uuid) returns table (joined integer, paid integer)
language sql stable security definer set search_path = '' as $$
  select (count(*) filter (where r.user_id is not null or r.paid_at is not null))::integer, (count(r.paid_at))::integer
  from public.referrals r where r.referrer_id = p_workspace and public.is_member(p_workspace);
$$;
revoke execute on function public.referral_counts(uuid) from public, anon;
grant execute on function public.referral_counts(uuid) to authenticated;

-- 7. For server code, once Stripe says a practice has paid: counts it towards whoever referred its owner, and gives them
-- any reward that earns. All at once, so nothing's counted without its reward. Returns the new rewards.
create function public.referral_paid(p_workspace uuid, p_every integer, p_pence integer)
returns table (workspace_id uuid, number integer)
language plpgsql security definer set search_path = '' as $$
declare
  referrer uuid;
begin
  update public.referrals r set paid_at = now()
    where r.paid_at is null and r.user_id in (select m.user_id from public.workspace_members m where m.workspace_id = p_workspace and m.role = 'owner')
    returning r.referrer_id into referrer;
  if referrer is null then return; end if;
  -- One at a time for each referrer, so two coaches paying at once are both counted.
  perform pg_advisory_xact_lock(hashtext(referrer::text));
  return query
    insert into public.referral_rewards as rr (workspace_id, number, pence)
      select referrer, n, p_pence
      from generate_series(1, (select count(*) from public.referrals r where r.referrer_id = referrer and r.paid_at is not null)::integer / p_every) n
      on conflict on constraint referral_rewards_pkey do nothing
      returning rr.workspace_id, rr.number;
end $$;
revoke execute on function public.referral_paid(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.referral_paid(uuid, integer, integer) to service_role;
