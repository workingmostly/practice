-- Coaches waiting for access, from the waitlist form on the website.
-- Nobody can read the list from the app or the website: it's only visible to the project's
-- owners in Supabase. Signing up goes through join_waitlist(), which can only add an address.
create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and length(email) between 3 and 254),
  source text not null default 'website',
  created_at timestamptz not null default now()
);
alter table public.waitlist enable row level security;
-- No policies: no direct access for anyone signed in or signed out.

create or replace function public.join_waitlist(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  e text := lower(trim(p_email));
begin
  if e is null or length(e) > 254 or e !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'invalid email' using errcode = '22023';
  end if;
  -- Joining twice is fine and says nothing about who's already on the list.
  insert into public.waitlist (email) values (e) on conflict (email) do nothing;
end;
$$;

revoke execute on function public.join_waitlist(text) from public;
grant execute on function public.join_waitlist(text) to anon, authenticated;
