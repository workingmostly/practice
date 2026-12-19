-- Training plans set by set. Each exercise now records which library exercise it is, every set
-- (warm-up, working, drop or to failure, with reps, weight, RPE or time), rest in seconds, and
-- the superset it belongs to. The older summary columns (sets, reps, load, rest) are still filled
-- in, so anything reading them keeps working. Plans saved before this have no set_list and are
-- converted the next time they're opened.
alter table public.program_exercises
  add column exercise_id text check (char_length(exercise_id) <= 80),
  add column measure text check (measure in ('weight_reps', 'reps_only', 'bodyweight_reps', 'duration', 'distance_duration', 'weight_duration')),
  add column set_list jsonb check (set_list is null or (jsonb_typeof(set_list) = 'array' and jsonb_array_length(set_list) <= 30)),
  add column rest_seconds smallint check (rest_seconds between 0 and 900),
  add column superset text check (char_length(superset) <= 40);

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
    insert into public.program_days (workspace_id, program_id, position, name)
      values (ws, p_program, i, coalesce(nullif(trim(d ->> 'name'), ''), 'Day ' || (i + 1)))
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
  insert into public.programs (workspace_id, name, description, split, weeks, is_template)
    values (src.workspace_id, left(coalesce(nullif(trim(p_name), ''), src.name || ' (copy)'), 120), src.description, src.split, src.weeks, p_template)
    returning id into new_id;
  for d in select * from public.program_days where program_id = p_program order by position loop
    insert into public.program_days (workspace_id, program_id, position, name)
      values (src.workspace_id, new_id, d.position, d.name) returning id into new_day;
    insert into public.program_exercises
      (workspace_id, day_id, position, name, sets, reps, load, rest, notes, exercise_id, measure, set_list, rest_seconds, superset)
      select workspace_id, new_day, position, name, sets, reps, load, rest, notes, exercise_id, measure, set_list, rest_seconds, superset
        from public.program_exercises where day_id = d.id;
  end loop;
  return new_id;
end $$;
