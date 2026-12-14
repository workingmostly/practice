-- Saves a program's days and exercises in one go: replaces what was there.
-- Runs as the caller, so Row Level Security still applies.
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
    insert into public.program_exercises (workspace_id, day_id, position, name, sets, reps, load, rest, notes)
      select ws, new_day, (e.ord - 1)::smallint, left(trim(e.val ->> 'name'), 120),
             nullif(e.val ->> 'sets', '')::smallint,
             nullif(left(trim(e.val ->> 'reps'), 40), ''),
             nullif(left(trim(e.val ->> 'load'), 40), ''),
             nullif(left(trim(e.val ->> 'rest'), 40), ''),
             nullif(left(trim(e.val ->> 'notes'), 500), '')
        from jsonb_array_elements(coalesce(d -> 'exercises', '[]'::jsonb)) with ordinality as e(val, ord)
       where coalesce(trim(e.val ->> 'name'), '') <> '';
    i := i + 1;
  end loop;
  update public.programs set updated_at = now() where id = p_program;
end $$;

-- Copies a program with its days and exercises. Returns the new program's id.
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
    insert into public.program_exercises (workspace_id, day_id, position, name, sets, reps, load, rest, notes)
      select workspace_id, new_day, position, name, sets, reps, load, rest, notes
        from public.program_exercises where day_id = d.id;
  end loop;
  return new_id;
end $$;

revoke execute on function public.save_program_days(uuid, jsonb) from public, anon;
revoke execute on function public.duplicate_program(uuid, text, boolean) from public, anon;
grant execute on function public.save_program_days(uuid, jsonb) to authenticated;
grant execute on function public.duplicate_program(uuid, text, boolean) to authenticated;
