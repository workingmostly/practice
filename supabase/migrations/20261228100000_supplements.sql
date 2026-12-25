-- Supplements, under Nutrition. The library of common ones lives in the app (apps/app/src/lib/supplements.ts).
--
-- `items` is a list of { id, name, link, dose, often, when, note } in the coach's order. `id` is a supplement in the
-- app's library, or one of the coach's own below.

-- 1. Supplements the coach has added to their library.
create table public.own_supplements (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  link_url text check (link_url ~* '^https?://' and char_length(link_url) <= 2000),
  created_at timestamptz not null default now()
);
create index own_supplements_workspace on public.own_supplements (workspace_id);
alter table public.own_supplements enable row level security;
create policy "members" on public.own_supplements for all
  using (public.is_member(workspace_id)) with check (public.is_member(workspace_id));

-- 2. A stack: several supplements saved together, to give to clients.
create table public.supplement_stacks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and octet_length(items::text) <= 60000),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index supplement_stacks_workspace on public.supplement_stacks (workspace_id);
create trigger supplement_stacks_touch before update on public.supplement_stacks
  for each row execute function public.touch_updated_at();
alter table public.supplement_stacks enable row level security;
create policy "members" on public.supplement_stacks for all
  using (public.is_member(workspace_id)) with check (public.is_member(workspace_id));

-- 3. What each client takes: their own copy, so changing a stack or another client never changes theirs. And how
--    they say they're getting on with it, which they can change whenever they like.
create table public.client_supplements (
  client_id uuid primary key references public.clients on delete cascade,
  workspace_id uuid not null references public.workspaces on delete cascade,
  items jsonb not null check (jsonb_typeof(items) = 'array' and octet_length(items::text) <= 60000),
  notes text check (char_length(notes) <= 4000),
  updated_at timestamptz not null default now(),
  answer text check (answer in ('most', 'some', 'rarely')),
  answer_note text check (char_length(answer_note) <= 500),
  answered_at timestamptz
);
create index client_supplements_workspace on public.client_supplements (workspace_id);
alter table public.client_supplements enable row level security;
create policy "members" on public.client_supplements for all
  using (public.is_member(workspace_id))
  with check (
    public.is_member(workspace_id)
    and exists (select 1 from public.clients c where c.id = client_id and c.workspace_id = client_supplements.workspace_id)
  );

-- 4. The client's nutrition link shows their supplements too, and works for a client who only has those.
create or replace function public.get_shared_nutrition(p_token uuid, p_day date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'day', p_day,
    'client', split_part(c.name, ' ', 1),
    'practice', jsonb_build_object('name', w.name, 'accent', w.profile_accent),
    'plan', case when p.id is not null then
      jsonb_build_object('name', p.name, 'calories', p.calories, 'protein_g', p.protein_g, 'carbs_g', p.carbs_g,
                         'fat_g', p.fat_g, 'link_url', p.link_url, 'notes', p.notes) end,
    'supplements', case when jsonb_array_length(s.items) > 0 then
      jsonb_build_object('items', s.items, 'notes', s.notes, 'answer', s.answer, 'answer_note', s.answer_note, 'answered_at', s.answered_at) end,
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'meal', l.meal, 'name', l.name, 'calories', l.calories,
                                          'protein_g', l.protein_g, 'carbs_g', l.carbs_g, 'fat_g', l.fat_g) order by l.created_at, l.id)
      from public.nutrition_logs l where l.client_id = c.id and l.day = p_day
    ), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(jsonb_build_object('name', r.name, 'calories', r.calories, 'protein_g', r.protein_g,
                                          'carbs_g', r.carbs_g, 'fat_g', r.fat_g) order by r.created_at desc)
      from (
        select * from (
          select distinct on (lower(l.name)) l.name, l.calories, l.protein_g, l.carbs_g, l.fat_g, l.created_at
          from public.nutrition_logs l where l.client_id = c.id
          order by lower(l.name), l.created_at desc
        ) latest order by latest.created_at desc limit 60
      ) r
    ), '[]'::jsonb)
  )
  from public.clients c
  join public.workspaces w on w.id = c.workspace_id
  left join public.client_nutrition cn on cn.client_id = c.id and cn.is_current
  left join public.nutrition_plans p on p.id = cn.nutrition_plan_id
  left join public.client_supplements s on s.client_id = c.id
  where c.nutrition_token = p_token and c.status <> 'archived'
    and (p.id is not null or jsonb_array_length(s.items) > 0)
$$;

-- 5. The client says how they're getting on. One answer, replaced each time, so a link can't be used to flood the
--    practice. True when there's a note the coach hasn't seen, so they're only told about those.
create function public.answer_shared_supplements(p_token uuid, p_answer text, p_note text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  s public.client_supplements;
  new_note text := nullif(left(trim(p_note), 500), '');
begin
  select cs.* into s from public.client_supplements cs join public.clients c on c.id = cs.client_id
    where c.nutrition_token = p_token and c.status <> 'archived' and jsonb_array_length(cs.items) > 0
    for update of cs;
  if s.client_id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_answer is null then raise exception 'no answer' using errcode = 'P0001'; end if;
  update public.client_supplements set answer = p_answer, answer_note = new_note, answered_at = now() where client_id = s.client_id;
  return new_note is not null and new_note is distinct from s.answer_note;
end
$$;
revoke execute on function public.answer_shared_supplements(uuid, text, text) from public;
grant execute on function public.answer_shared_supplements(uuid, text, text) to anon, authenticated;

-- 6. Being told about a client's note. Anyone who's already chosen hears about these the way they hear about workouts.
alter table public.notification_settings drop constraint notification_settings_check;
alter table public.notification_settings add constraint notification_settings_check check (
  email <@ array['enquiry', 'payment', 'waiver', 'workout', 'supplement'] and push <@ array['enquiry', 'payment', 'waiver', 'workout', 'supplement']
);
update public.notification_settings set email = array_append(email, 'supplement') where 'workout' = any(email);
update public.notification_settings set push = array_append(push, 'supplement') where 'workout' = any(push);
