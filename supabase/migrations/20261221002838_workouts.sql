-- Playing a program's workouts, by the coach in Practice or by the client from their plan link.
--
-- 1. Each client's program gets a private link: /w/<share_token>. Whoever has the link sees that client's
--    current program and can log workouts against it; nothing else about the practice or client.
alter table public.client_programs add column share_token uuid not null default gen_random_uuid();
create unique index client_programs_share_token on public.client_programs (share_token);

-- 2. A finished workout: what was done, set by set, against which day of which program.
--    entries: [{ exercise_id, name, measure, sets: [{ kind, reps, weight, time, done }] }]
create table public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  client_id uuid not null references public.clients on delete cascade,
  program_id uuid references public.programs on delete set null,
  day_name text not null check (char_length(day_name) between 1 and 80),
  day_position smallint,
  started_at timestamptz not null,
  finished_at timestamptz not null default now(),
  entries jsonb not null default '[]' check (jsonb_typeof(entries) = 'array' and pg_column_size(entries) < 100000),
  logged_by text not null default 'coach' check (logged_by in ('coach', 'client')),
  created_at timestamptz not null default now()
);
create index workout_logs_client on public.workout_logs (client_id, finished_at desc);
create index workout_logs_workspace on public.workout_logs (workspace_id);
create index workout_logs_program on public.workout_logs (program_id);
alter table public.workout_logs enable row level security;
-- Members of the practice, and only against their own clients and programs.
create policy "members" on public.workout_logs for all
  using (public.is_member(workspace_id))
  with check (
    public.is_member(workspace_id)
    and exists (select 1 from public.clients c where c.id = client_id and c.workspace_id = workout_logs.workspace_id)
    and (program_id is null or exists (select 1 from public.programs p where p.id = program_id and p.workspace_id = workout_logs.workspace_id))
  );

-- 3. The client's plan link: their current program, its days, the practice's name and look, and what they
--    logged last time for each day. Nothing if the link has been replaced or the program has ended.
create or replace function public.get_shared_program(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'client', split_part(c.name, ' ', 1),
    'practice', jsonb_build_object('name', w.name, 'handle', w.handle, 'logo_url', w.logo_url, 'accent', w.profile_accent),
    'program', jsonb_build_object('id', p.id, 'name', p.name, 'description', p.description, 'weeks', p.weeks),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object(
        'position', d.position, 'name', d.name,
        'program_exercises', coalesce((
          select jsonb_agg(to_jsonb(e) - 'id' - 'workspace_id' - 'day_id' order by e.position)
          from public.program_exercises e where e.day_id = d.id
        ), '[]'::jsonb)
      ) order by d.position)
      from public.program_days d where d.program_id = p.id
    ), '[]'::jsonb),
    'last', coalesce((
      select jsonb_object_agg(l.day_position::text, l.entries)
      from (
        select distinct on (day_position) day_position, entries
        from public.workout_logs
        where client_id = c.id and program_id = p.id and day_position is not null
        order by day_position, finished_at desc
      ) l
    ), '{}'::jsonb)
  )
  from public.client_programs cp
  join public.clients c on c.id = cp.client_id
  join public.programs p on p.id = cp.program_id
  join public.workspaces w on w.id = cp.workspace_id
  where cp.share_token = p_token and cp.is_current
$$;

-- 4. The client logs a finished workout from their link. At most 10 a day per link, so a link can't be
--    used to flood the practice.
create or replace function public.log_shared_workout(
  p_token uuid, p_day_position smallint, p_day_name text, p_started_at timestamptz, p_entries jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  cp public.client_programs;
  new_id uuid;
begin
  select * into cp from public.client_programs where share_token = p_token and is_current;
  if cp.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if (select count(*) from public.workout_logs
      where client_id = cp.client_id and logged_by = 'client' and created_at > now() - interval '1 day') >= 10 then
    raise exception 'too many workouts today' using errcode = 'P0001';
  end if;
  insert into public.workout_logs (workspace_id, client_id, program_id, day_name, day_position, started_at, entries, logged_by)
  values (cp.workspace_id, cp.client_id, cp.program_id, left(coalesce(nullif(p_day_name, ''), 'Workout'), 80), p_day_position,
          least(greatest(p_started_at, now() - interval '1 day'), now()), p_entries, 'client')
  returning id into new_id;
  return new_id;
end
$$;

revoke execute on function public.get_shared_program(uuid) from public;
revoke execute on function public.log_shared_workout(uuid, smallint, text, timestamptz, jsonb) from public;
grant execute on function public.get_shared_program(uuid) to anon, authenticated;
grant execute on function public.log_shared_workout(uuid, smallint, text, timestamptz, jsonb) to anon, authenticated;
