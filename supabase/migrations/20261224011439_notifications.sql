-- Telling coaches when something happens: by email, and in their browser or on their phone.

-- 1. What each person wants, and how. No row means the defaults in apps/app/src/lib/notifications.ts.
create table public.notification_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  email text[] not null,
  push text[] not null,
  updated_at timestamptz not null default now(),
  check (email <@ array['enquiry', 'payment', 'waiver', 'workout'] and push <@ array['enquiry', 'payment', 'waiver', 'workout'])
);
alter table public.notification_settings enable row level security;
create policy "own read" on public.notification_settings for select using (user_id = (select auth.uid()));
create policy "own add" on public.notification_settings for insert with check (user_id = (select auth.uid()));
create policy "own change" on public.notification_settings for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create trigger notification_settings_touch before update on public.notification_settings
  for each row execute function public.touch_updated_at();

-- 2. The browsers and phones each person has turned notifications on in. Written only by server code: a
--    browser belongs to whoever turned it on last. The address is a secret, so it's never read back either.
create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index push_devices_user on public.push_devices (user_id);
alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon, authenticated;

-- 3. What's been sent, so Stripe telling us twice doesn't tell the coach twice, and nobody can flood them.
create table public.notifications_sent (
  key text primary key check (length(key) <= 200),
  workspace_id uuid not null references public.workspaces on delete cascade,
  sent_at timestamptz not null default now()
);
create index notifications_sent_recent on public.notifications_sent (workspace_id, sent_at desc);
alter table public.notifications_sent enable row level security;
revoke all on public.notifications_sent from anon, authenticated;
