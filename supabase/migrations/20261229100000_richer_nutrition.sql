-- Nutrition plans that go further than macros, and a food diary to match. Both are only there for plans that ask for
-- them: `extras` is empty on every plan until a coach adds something, and an empty one looks and works as before.

-- 1. What a coach has added to a plan: more targets, foods, meals, things to read, and how detailed the diary is.
--    The app decides what's in it (apps/app/src/lib/plan-extras.ts).
alter table public.nutrition_plans add column extras jsonb not null default '{}'
  check (jsonb_typeof(extras) = 'object' and octet_length(extras::text) <= 60000);

-- 2. Food picked from the UK's food tables: which one, how much, and everything in it. The amounts are kept with the
--    entry, so better figures later never change what someone already logged. A client whose coach has hidden the
--    numbers can log something without knowing its calories, which isn't the same as none.
alter table public.nutrition_logs alter column calories drop not null;
alter table public.nutrition_logs
  add column food_code text check (char_length(food_code) <= 20),
  add column grams numeric(6, 1) check (grams > 0 and grams <= 5000),
  add column nutrients jsonb check (jsonb_typeof(nutrients) = 'object' and octet_length(nutrients::text) <= 2000);

-- 3. How a client felt around a meal.
create table public.nutrition_notes (
  client_id uuid not null references public.clients on delete cascade,
  workspace_id uuid not null references public.workspaces on delete cascade,
  day date not null,
  meal text not null check (meal in ('breakfast', 'lunch', 'dinner', 'snacks')),
  hunger text check (hunger in ('hungry', 'comfortable', 'full')),
  mood text check (mood in ('good', 'okay', 'low')),
  note text check (char_length(note) <= 500),
  updated_at timestamptz not null default now(),
  primary key (client_id, day, meal)
);
create index nutrition_notes_workspace on public.nutrition_notes (workspace_id);
alter table public.nutrition_notes enable row level security;
create policy "members" on public.nutrition_notes for all
  using (public.is_member(workspace_id))
  with check (
    public.is_member(workspace_id)
    and exists (select 1 from public.clients c where c.id = client_id and c.workspace_id = nutrition_notes.workspace_id)
  );

-- 4. What the link shows. When the coach has hidden the numbers they never leave the database, so they can't be found
--    by looking behind the page.
create or replace function public.get_shared_nutrition(p_token uuid, p_day date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'day', p_day,
    'client', split_part(c.name, ' ', 1),
    'practice', jsonb_build_object('name', w.name, 'accent', w.profile_accent),
    'plan', case when p.id is not null then
      jsonb_build_object('name', p.name, 'calories', case when not h.hidden then p.calories end, 'protein_g', case when not h.hidden then p.protein_g end,
                         'carbs_g', case when not h.hidden then p.carbs_g end, 'fat_g', case when not h.hidden then p.fat_g end,
                         'link_url', p.link_url, 'notes', p.notes, 'extras', case when h.hidden then p.extras - 'targets' else p.extras end) end,
    -- What the coach has added from their own library. Practice's guides aren't in the database until they're shared.
    'documents', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'url', i.url, 'kind', i.kind, 'provider', i.provider) order by d.ord)
      from jsonb_array_elements_text(case when jsonb_typeof(p.extras -> 'content') = 'array' then p.extras -> 'content' else '[]'::jsonb end) with ordinality d(id, ord)
      join public.content_items i on i.id::text = d.id and i.workspace_id = c.workspace_id
    ), '[]'::jsonb),
    'supplements', case when jsonb_array_length(s.items) > 0 then
      jsonb_build_object('items', s.items, 'notes', s.notes, 'answer', s.answer, 'answer_note', s.answer_note, 'answered_at', s.answered_at) end,
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'meal', l.meal, 'name', l.name, 'grams', l.grams, 'code', l.food_code)
          || case when h.hidden then jsonb_build_object('calories', null, 'protein_g', null, 'carbs_g', null, 'fat_g', null)
             else jsonb_build_object('calories', l.calories, 'protein_g', l.protein_g, 'carbs_g', l.carbs_g, 'fat_g', l.fat_g, 'nutrients', l.nutrients) end
        order by l.created_at, l.id)
      from public.nutrition_logs l where l.client_id = c.id and l.day = p_day
    ), '[]'::jsonb),
    'feelings', coalesce((
      select jsonb_agg(jsonb_build_object('meal', n.meal, 'hunger', n.hunger, 'mood', n.mood, 'note', n.note))
      from public.nutrition_notes n where n.client_id = c.id and n.day = p_day
    ), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(jsonb_build_object('name', r.name, 'grams', r.grams, 'code', r.food_code)
          || case when h.hidden then jsonb_build_object('calories', null, 'protein_g', null, 'carbs_g', null, 'fat_g', null)
             else jsonb_build_object('calories', r.calories, 'protein_g', r.protein_g, 'carbs_g', r.carbs_g, 'fat_g', r.fat_g, 'nutrients', r.nutrients) end
        order by r.created_at desc)
      from (
        select * from (
          select distinct on (lower(l.name)) l.name, l.calories, l.protein_g, l.carbs_g, l.fat_g, l.grams, l.food_code, l.nutrients, l.created_at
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
  cross join lateral (select coalesce(p.extras ->> 'hide_numbers', '') = 'true' as hidden) h
  left join public.client_supplements s on s.client_id = c.id
  where c.nutrition_token = p_token and c.status <> 'archived'
    and (p.id is not null or jsonb_array_length(s.items) > 0)
$$;

-- 5. Logging can say which food it was and what's in it. The new parts are optional, so the app that's live keeps
--    working while this one goes out.
drop function public.log_shared_food(uuid, date, text, text, integer, numeric, numeric, numeric);
create function public.log_shared_food(
  p_token uuid, p_day date, p_meal text, p_name text, p_calories integer, p_protein numeric, p_carbs numeric, p_fat numeric,
  p_code text default null, p_grams numeric default null, p_nutrients jsonb default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  c public.clients;
  hidden boolean;
  new_id uuid;
begin
  select cl.* into c from public.clients cl
    join public.client_nutrition cn on cn.client_id = cl.id and cn.is_current
    where cl.nutrition_token = p_token and cl.status <> 'archived';
  if c.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_day is null or p_day not between current_date - 7 and current_date + 1 then
    raise exception 'day out of range' using errcode = 'P0001';
  end if;
  if (select count(*) from public.nutrition_logs where client_id = c.id and created_at > now() - interval '1 day') >= 100 then
    raise exception 'too many foods today' using errcode = 'P0001';
  end if;
  select coalesce(p.extras ->> 'hide_numbers', '') = 'true' into hidden
    from public.client_nutrition cn join public.nutrition_plans p on p.id = cn.nutrition_plan_id
    where cn.client_id = c.id and cn.is_current limit 1;
  if p_calories is null and not coalesce(hidden, false) then raise exception 'calories missing' using errcode = 'P0001'; end if;
  insert into public.nutrition_logs (workspace_id, client_id, day, meal, name, calories, protein_g, carbs_g, fat_g, food_code, grams, nutrients)
  values (c.workspace_id, c.id, p_day, p_meal, left(trim(p_name), 120), p_calories, p_protein, p_carbs, p_fat, p_code, p_grams, p_nutrients)
  returning id into new_id;
  return new_id;
end
$$;

-- 6. How they felt around a meal: one note each, changed as often as they like. Saying nothing takes it away.
create function public.note_shared_meal(p_token uuid, p_day date, p_meal text, p_hunger text, p_mood text, p_note text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  c public.clients;
  said text := nullif(left(trim(p_note), 500), '');
begin
  select cl.* into c from public.clients cl
    join public.client_nutrition cn on cn.client_id = cl.id and cn.is_current
    join public.nutrition_plans p on p.id = cn.nutrition_plan_id and p.extras ->> 'detailed' = 'true'
    where cl.nutrition_token = p_token and cl.status <> 'archived';
  if c.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if p_day is null or p_day not between current_date - 7 and current_date + 1 then
    raise exception 'day out of range' using errcode = 'P0001';
  end if;
  if p_hunger is null and p_mood is null and said is null then
    delete from public.nutrition_notes where client_id = c.id and day = p_day and meal = p_meal;
    return false;
  end if;
  insert into public.nutrition_notes (client_id, workspace_id, day, meal, hunger, mood, note)
  values (c.id, c.workspace_id, p_day, p_meal, p_hunger, p_mood, said)
  on conflict (client_id, day, meal) do update set hunger = excluded.hunger, mood = excluded.mood, note = excluded.note, updated_at = now();
  return true;
end
$$;

revoke execute on function public.log_shared_food(uuid, date, text, text, integer, numeric, numeric, numeric, text, numeric, jsonb) from public;
revoke execute on function public.note_shared_meal(uuid, date, text, text, text, text) from public;
grant execute on function public.log_shared_food(uuid, date, text, text, integer, numeric, numeric, numeric, text, numeric, jsonb) to anon, authenticated;
grant execute on function public.note_shared_meal(uuid, date, text, text, text, text) to anon, authenticated;
