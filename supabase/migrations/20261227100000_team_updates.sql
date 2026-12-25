-- Telling Practice's own team (us, not coaches) who's joining, and how many coaches use it each day.

-- 1. The days each coach opened Practice. Only the day, never what they looked at. Written only by server code.
create table public.daily_activity (
  user_id uuid not null references auth.users on delete cascade,
  day date not null default (now() at time zone 'Europe/London')::date,
  primary key (user_id, day)
);
create index daily_activity_day on public.daily_activity (day);
alter table public.daily_activity enable row level security;
revoke all on public.daily_activity from anon, authenticated;

-- 2. What we've been told about is remembered beside what coaches have, so nothing's sent twice. Someone who has
--    only just signed up has no practice yet.
alter table public.notifications_sent alter column workspace_id drop not null;

-- 3. Yesterday, for the morning message. Our own admins aren't counted as active.
create function public.team_summary() returns jsonb
language sql stable security definer set search_path = '' as $$
  with d as (select (now() at time zone 'Europe/London')::date as today),
  active as (
    select a.user_id, a.day from public.daily_activity a
    where not exists (select 1 from public.platform_admins p where p.user_id = a.user_id)
  )
  select jsonb_build_object(
    'day', d.today - 1,
    'active_day', (select count(distinct user_id) from active where day = d.today - 1),
    'active_week', (select count(distinct user_id) from active where day between d.today - 7 and d.today - 1),
    'active_month', (select count(distinct user_id) from active where day between d.today - 30 and d.today - 1),
    'joined', (select count(*) from public.waitlist w where w.source = 'signup' and (w.created_at at time zone 'Europe/London')::date = d.today - 1),
    'set_up', (select count(*) from public.workspaces w where (w.created_at at time zone 'Europe/London')::date = d.today - 1),
    'waiting', (select count(*) from public.waitlist w where w.invited_at is null),
    'practices', (select count(*) from public.workspaces))
  from d;
$$;
revoke execute on function public.team_summary() from public, anon, authenticated;
grant execute on function public.team_summary() to service_role;
