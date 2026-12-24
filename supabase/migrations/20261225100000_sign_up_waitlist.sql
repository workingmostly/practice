-- Anyone can now create an account, with Google or email, just as they will once Practice is open to everyone.
-- Until then a new account goes on the waitlist, and can't set up a practice until an admin lets it in.
-- To open Practice to everyone: make has_access() return true.
drop trigger only_invited_sign_ups on auth.users;
drop function public.only_invited_sign_ups();

-- Whether the signed-in account may set up a practice. Someone who already has one isn't asked.
create function public.has_access() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_platform_admin() or exists (
    select 1 from auth.users u join public.waitlist w on w.email = lower(u.email)
    where u.id = auth.uid() and w.invited_at is not null);
$$;
revoke execute on function public.has_access() from public, anon;
grant execute on function public.has_access() to authenticated;

-- Onto the waitlist once the address is known to be theirs: straight away with Google, or when they use the
-- code we emailed. Someone already on it keeps their place, and someone already invited goes straight in.
create function public.wait_for_access() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is not null then
    insert into public.waitlist (email, source) values (lower(new.email), 'signup') on conflict (email) do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.wait_for_access() from public, anon, authenticated;
create trigger wait_for_access_new after insert on auth.users
  for each row when (new.email_confirmed_at is not null) execute function public.wait_for_access();
create trigger wait_for_access_confirmed after update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null) execute function public.wait_for_access();

create or replace function public.create_workspace(p_name text, p_handle text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare ws uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Not signed in';
  end if;
  if not public.has_access() then
    raise exception 'Still on the waitlist' using errcode = 'PT403';
  end if;
  insert into public.workspaces (name, handle) values (trim(p_name), lower(trim(p_handle)))
    returning id into ws;
  insert into public.workspace_members (workspace_id, user_id, role)
    values (ws, (select auth.uid()), 'owner');
  insert into public.intake_forms (workspace_id) values (ws);
  return ws;
end $$;

-- The website's form is gone: signing up is how you join now. Nobody outside can call what it used, in any of its
-- versions: a later one, live from the unmerged coach invites work, could let people in without an admin.
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.proname = 'join_waitlist' and p.pronamespace = 'public'::regnamespace loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;

-- The waitlist, now with names, and whether they've set up a practice.
drop function public.admin_waitlist();
create function public.admin_waitlist()
returns table (email text, name text, source text, joined_at timestamptz, invited_at timestamptz, signed_up_at timestamptz, has_practice boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_platform_admin();
  return query
    select w.email, p.full_name, w.source, w.created_at, w.invited_at, u.created_at,
      exists (select 1 from public.workspace_members m where m.user_id = u.id)
    from public.waitlist w
    -- An address that was typed in but never confirmed isn't an account yet.
    left join auth.users u on lower(u.email) = w.email and u.email_confirmed_at is not null
    left join public.profiles p on p.id = u.id
    order by (w.invited_at is not null), w.created_at desc;
end $$;
revoke execute on function public.admin_waitlist() from public, anon;
grant execute on function public.admin_waitlist() to authenticated;

-- Taking someone off the waitlist also removes the account they made to join it. Never one with a practice.
create or replace function public.admin_remove_from_waitlist(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  e text := lower(trim(p_email));
begin
  perform public.require_platform_admin();
  delete from auth.users u where lower(u.email) = e
    and not exists (select 1 from public.workspace_members m where m.user_id = u.id)
    and not exists (select 1 from public.platform_admins a where a.user_id = u.id);
  delete from public.waitlist where email = e;
end $$;
