-- Extra free seats for one practice, on top of the two everyone gets, given from the Admin page.
-- They're workspaces.bonus_free_clients, which is already in the live database (added there for coaches
-- who invite coaches). Until now nothing counted them.
alter table public.workspaces add column if not exists bonus_free_clients integer not null default 0 check (bonus_free_clients >= 0);

-- Owners can update their practice, but not this: a change from the app is quietly undone.
create or replace function public.keep_bonus_free_clients() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then new.bonus_free_clients := 0; else new.bonus_free_clients := old.bonus_free_clients; end if;
  end if;
  return new;
end $$;
create or replace trigger workspaces_keep_bonus before insert or update of bonus_free_clients on public.workspaces
  for each row execute function public.keep_bonus_free_clients();
revoke execute on function public.keep_bonus_free_clients() from public, anon, authenticated;

-- The free limit now counts them.
create or replace function public.enforce_client_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  free integer;
begin
  if new.status <> 'active' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'active' and old.workspace_id = new.workspace_id then return new; end if;
  -- One at a time per practice, so two at once can't both take the last free place.
  select 2 + w.bonus_free_clients into free from public.workspaces w where w.id = new.workspace_id for no key update;
  if exists (select 1 from public.practice_plans where workspace_id = new.workspace_id and status in ('active', 'trialing', 'past_due')) then
    return new;
  end if;
  if (select count(*) from public.clients where workspace_id = new.workspace_id and status = 'active') >= free then
    raise exception using errcode = 'PT402', message = 'The free plan covers ' || free || ' active clients.';
  end if;
  return new;
end $$;

-- Admin: sets how many extra seats a practice has.
create function public.admin_set_extra_seats(p_workspace uuid, p_seats integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_platform_admin();
  if p_seats is null or p_seats < 0 or p_seats > 500 then
    raise exception 'between 0 and 500' using errcode = '22023';
  end if;
  update public.workspaces set bonus_free_clients = p_seats where id = p_workspace;
  if not found then raise exception 'practice not found' using errcode = 'P0002'; end if;
end $$;
revoke execute on function public.admin_set_extra_seats(uuid, integer) from public, anon;
grant execute on function public.admin_set_extra_seats(uuid, integer) to authenticated;

-- The accounts list, now with each practice's seats.
drop function public.admin_accounts();
create function public.admin_accounts()
returns table (user_id uuid, email text, name text, practice text, handle text, clients bigint, signed_up_at timestamptz, last_sign_in_at timestamptz,
               workspace_id uuid, active_clients bigint, extra_seats integer, paid_seats integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_platform_admin();
  return query
    select u.id, u.email::text, p.full_name, ws.name, ws.handle::text,
      (select count(*) from public.clients c where c.workspace_id = ws.id),
      u.created_at, u.last_sign_in_at, ws.id,
      (select count(*) from public.clients c where c.workspace_id = ws.id and c.status = 'active'),
      ws.bonus_free_clients,
      (select pp.seats from public.practice_plans pp where pp.workspace_id = ws.id and pp.status in ('active', 'trialing', 'past_due'))
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join lateral (
      select w.id, w.name, w.handle, w.bonus_free_clients from public.workspace_members m
      join public.workspaces w on w.id = m.workspace_id
      where m.user_id = u.id order by m.created_at limit 1
    ) ws on true
    order by u.created_at desc;
end $$;
revoke execute on function public.admin_accounts() from public, anon;
grant execute on function public.admin_accounts() to authenticated;
