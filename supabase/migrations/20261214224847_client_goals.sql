-- A client's goals become a list of short tags (presets or the coach's own) instead of one
-- free-text line. Longer context belongs in the client's notes.

alter table public.clients
  add column goals text[] not null default '{}'
    check (cardinality(goals) <= 10 and coalesce(array_position(goals, null), 0) = 0);

update public.clients set goals = array[left(trim(goal), 60)] where coalesce(trim(goal), '') <> '';

-- The full-text column was built from goal and nothing reads it.
drop index if exists public.clients_search;
alter table public.clients drop column search;
alter table public.clients drop column goal;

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
  (select 'program', p.id, p.name, p.split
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
