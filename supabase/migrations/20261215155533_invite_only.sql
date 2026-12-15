-- Practice is invite-only for now. New accounts (Google, Apple or email) are refused unless the
-- address is on the waitlist and has been let in. Existing accounts sign in as before.
-- To let someone in: update public.waitlist set invited_at = now() where email = '...';
alter table public.waitlist add column invited_at timestamptz;

create or replace function public.only_invited_sign_ups() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.waitlist w
    where w.email = lower(new.email) and w.invited_at is not null
  ) then
    raise exception 'Practice is invite-only for now' using errcode = 'P0001';
  end if;
  return new;
end $$;

revoke execute on function public.only_invited_sign_ups() from public, anon, authenticated;

create trigger only_invited_sign_ups before insert on auth.users
  for each row execute function public.only_invited_sign_ups();
