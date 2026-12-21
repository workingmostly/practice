-- Plan links show the apps the practice offers its clients (workspaces.apps).
create or replace function public.get_shared_program(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'client', split_part(c.name, ' ', 1),
    'practice', jsonb_build_object('name', w.name, 'handle', w.handle, 'logo_url', w.logo_url, 'accent', w.profile_accent, 'apps', w.apps),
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
