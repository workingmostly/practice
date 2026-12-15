-- Practice's own admins: they see the waitlist and every account, and let people in.
-- Nobody reads or changes the table from the app or the website; the functions below check it.
create table public.platform_admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
-- No policies: no direct access for anyone signed in or signed out.

create or replace function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins a where a.user_id = auth.uid())
$$;

create or replace function public.require_platform_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then
    raise exception 'only Practice admins can do that' using errcode = '42501';
  end if;
end $$;

-- The waitlist, people still waiting first, with whether each address has signed up yet.
create or replace function public.admin_waitlist()
returns table (email text, source text, joined_at timestamptz, invited_at timestamptz, signed_up_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_platform_admin();
  return query
    select w.email, w.source, w.created_at, w.invited_at, u.created_at
    from public.waitlist w
    left join auth.users u on lower(u.email) = w.email
    order by (w.invited_at is not null), w.created_at desc;
end $$;

-- Every account, newest first, with its practice and how many clients it has.
create or replace function public.admin_accounts()
returns table (user_id uuid, email text, name text, practice text, handle text, clients bigint, signed_up_at timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_platform_admin();
  return query
    select u.id, u.email::text, p.full_name, ws.name, ws.handle::text,
      (select count(*) from public.clients c where c.workspace_id = ws.id),
      u.created_at, u.last_sign_in_at
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join lateral (
      select w.id, w.name, w.handle from public.workspace_members m
      join public.workspaces w on w.id = m.workspace_id
      where m.user_id = u.id order by m.created_at limit 1
    ) ws on true
    order by u.created_at desc;
end $$;

-- Let an address in: it can now create an account with Google, Apple or email.
-- Adds it to the waitlist if it isn't there already.
create or replace function public.admin_invite(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  e text := lower(trim(p_email));
begin
  perform public.require_platform_admin();
  if e is null or length(e) > 254 or e !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'invalid email' using errcode = '22023';
  end if;
  insert into public.waitlist (email, source, invited_at) values (e, 'invite', now())
  on conflict (email) do update set invited_at = coalesce(public.waitlist.invited_at, now());
end $$;

-- Take an invite back. Only stops a new account being made: an existing account keeps working.
create or replace function public.admin_uninvite(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_platform_admin();
  update public.waitlist set invited_at = null where email = lower(trim(p_email));
end $$;

-- Take an address off the waitlist altogether.
create or replace function public.admin_remove_from_waitlist(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_platform_admin();
  delete from public.waitlist where email = lower(trim(p_email));
end $$;

revoke execute on function public.is_platform_admin(), public.require_platform_admin(), public.admin_waitlist(),
  public.admin_accounts(), public.admin_invite(text), public.admin_uninvite(text), public.admin_remove_from_waitlist(text)
  from public, anon;
grant execute on function public.is_platform_admin(), public.admin_waitlist(), public.admin_accounts(),
  public.admin_invite(text), public.admin_uninvite(text), public.admin_remove_from_waitlist(text)
  to authenticated;

-- The first account is Practice's owner, who becomes the first admin.
insert into public.platform_admins (user_id) select id from auth.users order by created_at limit 1;
