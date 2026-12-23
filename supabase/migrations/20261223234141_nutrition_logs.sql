-- Clients follow their nutrition plan and log what they eat in Practice.
--
-- 1. Each client gets one private link, /n/<nutrition_token>. It belongs to the client rather than the plan,
--    so it keeps working when their coach changes the plan: they'll open it every day.
alter table public.clients add column nutrition_token uuid not null default gen_random_uuid();
create unique index clients_nutrition_token on public.clients (nutrition_token);

-- 2. One thing they ate. `day` is the date where the client is, not the server's.
create table public.nutrition_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  client_id uuid not null references public.clients on delete cascade,
  day date not null,
  meal text not null check (meal in ('breakfast', 'lunch', 'dinner', 'snacks')),
  name text not null check (char_length(name) between 1 and 120),
  calories integer not null check (calories between 0 and 10000),
  protein_g numeric(5, 1) check (protein_g between 0 and 1000),
  carbs_g numeric(5, 1) check (carbs_g between 0 and 2000),
  fat_g numeric(5, 1) check (fat_g between 0 and 1000),
  created_at timestamptz not null default now()
);
create index nutrition_logs_client on public.nutrition_logs (client_id, day desc);
create index nutrition_logs_workspace on public.nutrition_logs (workspace_id);
alter table public.nutrition_logs enable row level security;
create policy "members" on public.nutrition_logs for all
  using (public.is_member(workspace_id))
  with check (
    public.is_member(workspace_id)
    and exists (select 1 from public.clients c where c.id = client_id and c.workspace_id = nutrition_logs.workspace_id)
  );

-- 3. What the link shows: their current plan, one day's food, and what they've eaten lately to add
--    again. Nothing if they're not on a plan or the coach has archived them.
create function public.get_shared_nutrition(p_token uuid, p_day date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'day', p_day,
    'client', split_part(c.name, ' ', 1),
    'practice', jsonb_build_object('name', w.name, 'accent', w.profile_accent),
    'plan', jsonb_build_object('name', p.name, 'calories', p.calories, 'protein_g', p.protein_g, 'carbs_g', p.carbs_g,
                               'fat_g', p.fat_g, 'link_url', p.link_url, 'notes', p.notes),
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
  join public.client_nutrition cn on cn.client_id = c.id and cn.is_current
  join public.nutrition_plans p on p.id = cn.nutrition_plan_id
  join public.workspaces w on w.id = c.workspace_id
  where c.nutrition_token = p_token and c.status <> 'archived'
$$;

-- 4. The client adds food. Only for the last week (and tomorrow, for time zones ahead of the server), and at
--    most 100 things a day, so a link can't be used to flood the practice.
create function public.log_shared_food(
  p_token uuid, p_day date, p_meal text, p_name text, p_calories integer, p_protein numeric, p_carbs numeric, p_fat numeric
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  c public.clients;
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
  insert into public.nutrition_logs (workspace_id, client_id, day, meal, name, calories, protein_g, carbs_g, fat_g)
  values (c.workspace_id, c.id, p_day, p_meal, left(trim(p_name), 120), p_calories, p_protein, p_carbs, p_fat)
  returning id into new_id;
  return new_id;
end
$$;

-- 5. And takes it off again, for the same days they can add to.
create function public.remove_shared_food(p_token uuid, p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.nutrition_logs l using public.clients c
    where l.id = p_id and c.id = l.client_id and c.nutrition_token = p_token and c.status <> 'archived'
      and l.day >= current_date - 7;
  return found;
end
$$;

revoke execute on function public.get_shared_nutrition(uuid, date) from public;
revoke execute on function public.log_shared_food(uuid, date, text, text, integer, numeric, numeric, numeric) from public;
revoke execute on function public.remove_shared_food(uuid, uuid) from public;
grant execute on function public.get_shared_nutrition(uuid, date) to anon, authenticated;
grant execute on function public.log_shared_food(uuid, date, text, text, integer, numeric, numeric, numeric) to anon, authenticated;
grant execute on function public.remove_shared_food(uuid, uuid) to anon, authenticated;
