-- The iPhones each coach has turned notifications on in. Written only by server code, like push_devices: a phone
-- belongs to whoever signed in on it last, and the token is never read back.
create table public.phone_devices (
  token text primary key check (token ~ '^[0-9a-f]{64,200}$'),
  user_id uuid not null references auth.users on delete cascade,
  -- Builds run from Xcode get theirs through Apple's test service.
  sandbox boolean not null default false,
  created_at timestamptz not null default now()
);
create index phone_devices_user on public.phone_devices (user_id);
alter table public.phone_devices enable row level security;
revoke all on public.phone_devices from anon, authenticated;
