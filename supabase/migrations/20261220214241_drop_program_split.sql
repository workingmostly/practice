-- A plan is a split: a set of workouts, named for what it is. Push / pull / legs and the like are
-- templates a plan starts from (Practice's own, in the app), not a property of the plan, so the
-- split column goes. Apply only once no deployed code reads it.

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
    insert into public.program_days (workspace_id, program_id, position, name)
      values (src.workspace_id, new_id, d.position, d.name) returning id into new_day;
    insert into public.program_exercises
      (workspace_id, day_id, position, name, sets, reps, load, rest, notes, exercise_id, measure, set_list, rest_seconds, superset)
      select workspace_id, new_day, position, name, sets, reps, load, rest, notes, exercise_id, measure, set_list, rest_seconds, superset
        from public.program_exercises where day_id = d.id;
  end loop;
  return new_id;
end $$;

-- Search shows a plan's number of days under its name, as the rest of the app does.
create or replace function public.search_workspace(ws uuid, q text)
returns table (kind text, id uuid, title text, subtitle text)
language sql stable set search_path = '' as $$
  -- RLS still applies: this runs as the caller.
  (select 'client', c.id, c.name, coalesce(nullif(array_to_string(c.goals, ', '), ''), c.email::text)
     from public.clients c
    where c.workspace_id = ws and c.status <> 'archived'
      and (c.name ilike '%' || q || '%' or c.email::text ilike '%' || q || '%' or array_to_string(c.goals, ' ') ilike '%' || q || '%')
    order by c.name limit 8)
  union all
  (select 'program', p.id, p.name,
          (select count(*) from public.program_days d where d.program_id = p.id)::text
            || case when (select count(*) from public.program_days d where d.program_id = p.id) = 1 then ' day' else ' days' end
     from public.programs p
    where p.workspace_id = ws and p.archived_at is null and p.name ilike '%' || q || '%'
    order by p.name limit 5)
  union all
  (select 'nutrition', n.id, n.name, n.calories::text || ' kcal'
     from public.nutrition_plans n
    where n.workspace_id = ws and n.archived_at is null and n.name ilike '%' || q || '%'
    order by n.name limit 5)
  union all
  (select 'content', ci.id, ci.title, ci.provider
     from public.content_items ci
    where ci.workspace_id = ws and ci.title ilike '%' || q || '%'
    order by ci.created_at desc limit 5);
$$;

alter table public.programs drop column split;
