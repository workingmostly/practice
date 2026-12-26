-- A day of a training plan can be a run, ride, swim or row instead of a list of exercises, so one plan can mix strength and
-- conditioning. A day with a session has no exercises.
--
-- session: { sport, note, blocks: [{ times, steps: [{ amount, unit, effort, target }] }] }. See lib/conditioning.ts.
alter table public.program_days add column session jsonb check (jsonb_typeof(session) = 'object' and pg_column_size(session) < 20000);

create or replace function public.save_program_days(p_program uuid, p_days jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  ws uuid;
  d jsonb;
  new_day uuid;
  i int := 0;
begin
  select workspace_id into ws from public.programs where id = p_program;
  if ws is null or not public.is_member(ws) then
    raise exception 'Program not found';
  end if;
  delete from public.program_days where program_id = p_program;
  for d in select value from jsonb_array_elements(coalesce(p_days, '[]'::jsonb)) loop
    insert into public.program_days (workspace_id, program_id, position, name, strong_url, strong_for, session)
      values (ws, p_program, i, coalesce(nullif(trim(d ->> 'name'), ''), 'Day ' || (i + 1)), nullif(trim(d ->> 'strong_url'), ''), nullif(d ->> 'strong_for', ''),
              case when jsonb_typeof(d -> 'session') = 'object' then d -> 'session' end)
      returning id into new_day;
    insert into public.program_exercises
      (workspace_id, day_id, position, name, sets, reps, load, rest, notes, exercise_id, measure, set_list, rest_seconds, superset)
      select ws, new_day, (e.ord - 1)::smallint, left(trim(e.val ->> 'name'), 120),
             coalesce(nullif(e.val ->> 'sets', '')::smallint,
                      case when jsonb_typeof(e.val -> 'set_list') = 'array' then jsonb_array_length(e.val -> 'set_list')::smallint end),
             nullif(left(trim(e.val ->> 'reps'), 40), ''),
             nullif(left(trim(e.val ->> 'load'), 40), ''),
             nullif(left(trim(e.val ->> 'rest'), 40), ''),
             nullif(left(trim(e.val ->> 'notes'), 500), ''),
             nullif(left(trim(e.val ->> 'exercise_id'), 80), ''),
             nullif(e.val ->> 'measure', ''),
             case when jsonb_typeof(e.val -> 'set_list') = 'array' then e.val -> 'set_list' end,
             nullif(e.val ->> 'rest_seconds', '')::smallint,
             nullif(left(trim(e.val ->> 'superset'), 40), '')
        from jsonb_array_elements(coalesce(d -> 'exercises', '[]'::jsonb)) with ordinality as e(val, ord)
       where coalesce(trim(e.val ->> 'name'), '') <> '';
    i := i + 1;
  end loop;
  update public.programs set updated_at = now() where id = p_program;
end $$;

create or replace function public.duplicate_program(p_program uuid, p_name text, p_template boolean default false)
returns uuid language plpgsql set search_path = '' as $$
declare
  src public.programs;
  new_id uuid;
  d public.program_days;
  new_day uuid;
begin
  select * into src from public.programs where id = p_program;
  if src.id is null or not public.is_member(src.workspace_id) then
    raise exception 'Program not found';
  end if;
  insert into public.programs (workspace_id, name, description, weeks, is_template)
    values (src.workspace_id, left(coalesce(nullif(trim(p_name), ''), src.name || ' (copy)'), 120), src.description, src.weeks, p_template)
    returning id into new_id;
  for d in select * from public.program_days where program_id = p_program order by position loop
    insert into public.program_days (workspace_id, program_id, position, name, strong_url, strong_for, session)
      values (src.workspace_id, new_id, d.position, d.name, d.strong_url, d.strong_for, d.session) returning id into new_day;
    insert into public.program_exercises
      (workspace_id, day_id, position, name, sets, reps, load, rest, notes, exercise_id, measure, set_list, rest_seconds, superset)
      select workspace_id, new_day, position, name, sets, reps, load, rest, notes, exercise_id, measure, set_list, rest_seconds, superset
        from public.program_exercises where day_id = d.id;
  end loop;
  return new_id;
end $$;

-- Plan links show each day's session.
create or replace function public.get_shared_program(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'client', split_part(c.name, ' ', 1),
    'practice', jsonb_build_object('name', w.name, 'handle', w.handle, 'logo_url', w.logo_url, 'accent', w.profile_accent, 'apps', w.apps),
    'program', jsonb_build_object('id', p.id, 'name', p.name, 'description', p.description, 'weeks', p.weeks),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object(
        'position', d.position, 'name', d.name, 'strong_url', d.strong_url, 'strong_for', d.strong_for, 'session', d.session,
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
