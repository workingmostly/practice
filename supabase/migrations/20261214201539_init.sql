-- Practice: initial schema.
-- Every business table carries workspace_id, and Row Level Security lets a signed-in user
-- reach a row only if they are a member of that workspace.

create extension if not exists citext with schema extensions;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- People and workspaces
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- A profile row for every new sign-up, filled from the identity provider where possible.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  handle extensions.citext not null unique check (handle ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'),
  logo_url text,
  currency text not null default 'GBP' check (currency in ('GBP', 'EUR', 'USD')),
  timezone text not null default 'Europe/London',
  -- public profile
  headline text,
  bio text,
  location text,
  specialisms text[] not null default '{}',
  links jsonb not null default '[]'::jsonb,
  booking_url text,
  profile_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger workspaces_touch before update on public.workspaces
  for each row execute function public.touch_updated_at();

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'coach')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user on public.workspace_members (user_id);

-- Membership test used by every policy. Security definer so policies on
-- workspace_members itself don't recurse.
create or replace function public.is_member(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_owner(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = (select auth.uid()) and m.role = 'owner'
  );
$$;

-- Creating a workspace also makes the caller its owner, in one step.
create or replace function public.create_workspace(p_name text, p_handle text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare ws uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Not signed in';
  end if;
  insert into public.workspaces (name, handle) values (trim(p_name), lower(trim(p_handle)))
    returning id into ws;
  insert into public.workspace_members (workspace_id, user_id, role)
    values (ws, (select auth.uid()), 'owner');
  insert into public.intake_forms (workspace_id) values (ws);
  return ws;
end $$;

create or replace function public.handle_available(p_handle text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.workspaces where handle = lower(trim(p_handle)));
$$;

-- ---------------------------------------------------------------------------
-- Clients
-- ---------------------------------------------------------------------------

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  email extensions.citext,
  phone text,
  avatar_url text,
  status text not null default 'active' check (status in ('active', 'paused', 'lead', 'archived')),
  goal text,
  training_app text,      -- hevy, strong, runna, garmin, strava, trainingpeaks, other, none
  nutrition_app text,     -- myfitnesspal, macro, cronometer, other, none
  preferred_contact text check (preferred_contact in ('whatsapp', 'email', 'phone', 'sms', 'instagram')),
  contact_handle text,    -- phone number, email or @handle for the preferred contact
  started_on date,
  notes text,
  tags text[] not null default '{}',
  search tsvector generated always as (
    to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(email::text, '') || ' ' || coalesce(goal, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clients_workspace on public.clients (workspace_id, status);
create index clients_search on public.clients using gin (search);
create trigger clients_touch before update on public.clients
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Programs and nutrition
-- ---------------------------------------------------------------------------

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text,
  split text not null default 'custom'
    check (split in ('full_body', 'upper_lower', 'push_pull_legs', 'body_part', 'hybrid', 'running', 'custom')),
  weeks smallint check (weeks between 1 and 52),
  is_template boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index programs_workspace on public.programs (workspace_id);
create trigger programs_touch before update on public.programs
  for each row execute function public.touch_updated_at();

create table public.program_days (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  program_id uuid not null references public.programs on delete cascade,
  position smallint not null default 0,
  name text not null default 'Day'
);
create index program_days_program on public.program_days (program_id, position);

create table public.program_exercises (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  day_id uuid not null references public.program_days on delete cascade,
  position smallint not null default 0,
  name text not null,
  sets smallint,
  reps text,      -- "8", "8-10", "AMRAP", "5 km"
  load text,      -- "80 kg", "RPE 8", "70%"
  rest text,
  notes text
);
create index program_exercises_day on public.program_exercises (day_id, position);

create table public.nutrition_plans (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  calories integer check (calories between 0 and 10000),
  protein_g integer check (protein_g between 0 and 1000),
  carbs_g integer check (carbs_g between 0 and 2000),
  fat_g integer check (fat_g between 0 and 1000),
  link_url text,  -- an external plan (Notion, Google Doc)
  notes text,
  is_template boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index nutrition_plans_workspace on public.nutrition_plans (workspace_id);
create trigger nutrition_plans_touch before update on public.nutrition_plans
  for each row execute function public.touch_updated_at();

create table public.client_programs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  client_id uuid not null references public.clients on delete cascade,
  program_id uuid not null references public.programs on delete cascade,
  starts_on date not null default current_date,
  ends_on date,
  is_current boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index client_programs_one_current on public.client_programs (client_id) where is_current;
create index client_programs_program on public.client_programs (program_id);

create table public.client_nutrition (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  client_id uuid not null references public.clients on delete cascade,
  nutrition_plan_id uuid not null references public.nutrition_plans on delete cascade,
  starts_on date not null default current_date,
  ends_on date,
  is_current boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index client_nutrition_one_current on public.client_nutrition (client_id) where is_current;
create index client_nutrition_plan on public.client_nutrition (nutrition_plan_id);

-- ---------------------------------------------------------------------------
-- Calendar and check-ins
-- ---------------------------------------------------------------------------

create table public.events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  client_id uuid references public.clients on delete set null,
  kind text not null default 'session' check (kind in ('session', 'check_in', 'other')),
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  location text,
  meet_url text,
  notes text,
  status text not null default 'confirmed' check (status in ('confirmed', 'tentative', 'cancelled')),
  source text not null default 'practice' check (source in ('practice', 'google')),
  google_calendar_id text,
  google_event_id text,
  google_etag text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at >= starts_at)
);
create index events_workspace_time on public.events (workspace_id, starts_at);
create index events_client on public.events (client_id, starts_at);
create unique index events_google on public.events (workspace_id, google_event_id) where google_event_id is not null;
create trigger events_touch before update on public.events
  for each row execute function public.touch_updated_at();

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  client_id uuid not null references public.clients on delete cascade,
  event_id uuid unique references public.events on delete set null,
  scheduled_at timestamptz,
  status text not null default 'upcoming' check (status in ('upcoming', 'to_review', 'done', 'missed')),
  notes text,
  transcript text,
  transcript_source text check (transcript_source in ('google_meet', 'manual')),
  transcript_fetched_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index check_ins_workspace on public.check_ins (workspace_id, scheduled_at);
create index check_ins_client on public.check_ins (client_id, scheduled_at);
create trigger check_ins_touch before update on public.check_ins
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Content (links only: nothing is uploaded)
-- ---------------------------------------------------------------------------

create table public.content_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  url text not null check (url ~* '^https?://'),
  provider text,        -- youtube, notion, google_docs, loom, vimeo, link
  kind text not null default 'link' check (kind in ('video', 'document', 'link')),
  title text not null,
  description text,
  thumbnail_url text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index content_items_workspace on public.content_items (workspace_id, created_at desc);

create table public.content_shares (
  workspace_id uuid not null references public.workspaces on delete cascade,
  content_id uuid not null references public.content_items on delete cascade,
  client_id uuid not null references public.clients on delete cascade,
  shared_at timestamptz not null default now(),
  primary key (content_id, client_id)
);
create index content_shares_client on public.content_shares (client_id);

-- ---------------------------------------------------------------------------
-- Inbox and the intake form
-- ---------------------------------------------------------------------------

create table public.intake_forms (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references public.workspaces on delete cascade,
  title text not null default 'Work with me',
  intro text,
  -- [{ id, label, type: short|long|email|phone|select|multi, required, options[] }]
  fields jsonb not null default '[
    {"id":"name","label":"Your name","type":"short","required":true},
    {"id":"email","label":"Email","type":"email","required":true},
    {"id":"goal","label":"What would you like to achieve?","type":"long","required":true},
    {"id":"experience","label":"How long have you been training?","type":"select","required":false,
     "options":["Just starting","Under a year","1 to 3 years","Over 3 years"]}
  ]'::jsonb,
  success_message text not null default 'Thanks, I''ll be in touch soon.',
  published boolean not null default true,
  updated_at timestamptz not null default now()
);
create trigger intake_forms_touch before update on public.intake_forms
  for each row execute function public.touch_updated_at();

create table public.inbox_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  source text not null check (source in ('practice_form', 'gmail', 'google_forms', 'typeform')),
  kind text not null default 'enquiry' check (kind in ('enquiry', 'message')),
  client_id uuid references public.clients on delete set null,
  from_name text,
  from_email extensions.citext,
  subject text,
  body text,
  data jsonb not null default '{}'::jsonb,   -- form answers or message metadata
  external_id text,                          -- provider id, for de-duplication
  thread_url text,                           -- open the original in Gmail, Typeform etc.
  received_at timestamptz not null default now(),
  read_at timestamptz,
  archived_at timestamptz
);
create index inbox_items_workspace on public.inbox_items (workspace_id, archived_at, received_at desc);
create unique index inbox_items_external on public.inbox_items (workspace_id, source, external_id)
  where external_id is not null;

-- ---------------------------------------------------------------------------
-- Tasks and reminders
-- ---------------------------------------------------------------------------

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  client_id uuid references public.clients on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  due_at timestamptz,
  done_at timestamptz,
  snoozed_until timestamptz,
  kind text not null default 'manual' check (kind in ('manual', 'system')),
  system_key text,   -- e.g. invoice_failed:<id>, so system tasks are not duplicated
  created_at timestamptz not null default now()
);
create index tasks_workspace on public.tasks (workspace_id, done_at, due_at);
create unique index tasks_system_key on public.tasks (workspace_id, system_key) where system_key is not null;

-- ---------------------------------------------------------------------------
-- Billing
-- ---------------------------------------------------------------------------

create table public.services (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text,
  price_pence integer not null check (price_pence >= 0),
  billing_interval text not null default 'month'
    check (billing_interval in ('one_off', 'week', 'four_weeks', 'month')),
  position smallint not null default 0,
  published boolean not null default true,
  stripe_price_id text,
  created_at timestamptz not null default now()
);
create index services_workspace on public.services (workspace_id, position);

create table public.stripe_accounts (
  workspace_id uuid primary key references public.workspaces on delete cascade,
  account_id text not null unique,
  charges_enabled boolean not null default false,
  details_submitted boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  client_id uuid references public.clients on delete set null,
  service_id uuid references public.services on delete set null,
  description text not null,
  amount_pence integer not null check (amount_pence > 0),
  currency text not null default 'GBP',
  status text not null default 'open' check (status in ('draft', 'open', 'paid', 'failed', 'void')),
  kind text not null default 'payment_link' check (kind in ('payment_link', 'invoice', 'manual')),
  stripe_object_id text,
  url text,
  due_on date,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index invoices_workspace on public.invoices (workspace_id, status, created_at desc);
create index invoices_client on public.invoices (client_id);
create unique index invoices_stripe on public.invoices (stripe_object_id) where stripe_object_id is not null;
create trigger invoices_touch before update on public.invoices
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Integrations (tokens live in Supabase Vault, never in this table)
-- ---------------------------------------------------------------------------

create table public.integrations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  provider text not null check (provider in ('google', 'stripe', 'typeform', 'hevy')),
  status text not null default 'connected' check (status in ('connected', 'error', 'disconnected')),
  account_label text,          -- e.g. the connected Google address
  scopes text[] not null default '{}',
  settings jsonb not null default '{}'::jsonb,   -- per-feature switches, chosen calendars and forms
  sync_state jsonb not null default '{}'::jsonb, -- sync tokens, watch channels, cursors
  secret_id uuid,              -- vault.secrets id holding the token payload
  last_error text,
  updated_at timestamptz not null default now(),
  unique (workspace_id, provider)
);
create trigger integrations_touch before update on public.integrations
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
create policy "own profile" on public.profiles
  for all using (id = (select auth.uid())) with check (id = (select auth.uid()));

alter table public.workspaces enable row level security;
create policy "members read" on public.workspaces for select using (public.is_member(id));
create policy "owners update" on public.workspaces for update using (public.is_owner(id)) with check (public.is_owner(id));
create policy "owners delete" on public.workspaces for delete using (public.is_owner(id));
-- inserts go through create_workspace()

alter table public.workspace_members enable row level security;
create policy "members read members" on public.workspace_members for select using (public.is_member(workspace_id));
create policy "owners manage members" on public.workspace_members for all
  using (public.is_owner(workspace_id)) with check (public.is_owner(workspace_id));

-- The same member-only policy on every workspace table.
do $$
declare t text;
begin
  foreach t in array array[
    'clients', 'programs', 'program_days', 'program_exercises', 'nutrition_plans',
    'client_programs', 'client_nutrition', 'events', 'check_ins', 'content_items',
    'content_shares', 'intake_forms', 'inbox_items', 'tasks', 'services', 'invoices'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "members" on public.%I for all using (public.is_member(workspace_id)) with check (public.is_member(workspace_id))',
      t
    );
  end loop;
end $$;

-- Stripe and integration rows are written only by server code (service role); members can read them.
alter table public.stripe_accounts enable row level security;
create policy "members read" on public.stripe_accounts for select using (public.is_member(workspace_id));

alter table public.integrations enable row level security;
create policy "members read" on public.integrations for select using (public.is_member(workspace_id));
create policy "members update settings" on public.integrations for update
  using (public.is_member(workspace_id)) with check (public.is_member(workspace_id));

-- ---------------------------------------------------------------------------
-- Search (⌘K)
-- ---------------------------------------------------------------------------

create or replace function public.search_workspace(ws uuid, q text)
returns table (kind text, id uuid, title text, subtitle text)
language sql stable set search_path = '' as $$
  -- RLS still applies: this runs as the caller.
  (select 'client', c.id, c.name, coalesce(c.goal, c.email::text)
     from public.clients c
    where c.workspace_id = ws and c.status <> 'archived'
      and (c.name ilike '%' || q || '%' or c.email::text ilike '%' || q || '%' or c.goal ilike '%' || q || '%')
    order by c.name limit 8)
  union all
  (select 'program', p.id, p.name, p.split
     from public.programs p
    where p.workspace_id = ws and p.archived_at is null and p.name ilike '%' || q || '%'
    order by p.name limit 5)
  union all
  (select 'nutrition', n.id, n.name, n.calories::text || ' kcal'
     from public.nutrition_plans n
    where n.workspace_id = ws and n.archived_at is null and n.name ilike '%' || q || '%'
    order by n.name limit 5)
  union all
  (select 'content', ci.id, ci.title, ci.provider
     from public.content_items ci
    where ci.workspace_id = ws and ci.title ilike '%' || q || '%'
    order by ci.created_at desc limit 5);
$$;

-- ---------------------------------------------------------------------------
-- Public profile and intake form (no sign-in). Only published fields leave the database.
-- ---------------------------------------------------------------------------

create or replace function public.get_public_profile(p_handle text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', w.name, 'handle', w.handle, 'logo_url', w.logo_url, 'headline', w.headline,
    'bio', w.bio, 'location', w.location, 'specialisms', w.specialisms, 'links', w.links,
    'booking_url', w.booking_url, 'currency', w.currency,
    'services', coalesce((
      select jsonb_agg(jsonb_build_object('name', s.name, 'description', s.description,
        'price_pence', s.price_pence, 'billing_interval', s.billing_interval) order by s.position)
        from public.services s where s.workspace_id = w.id and s.published), '[]'::jsonb),
    'form', (
      select jsonb_build_object('title', f.title, 'intro', f.intro, 'fields', f.fields,
        'success_message', f.success_message)
        from public.intake_forms f where f.workspace_id = w.id and f.published)
  )
  from public.workspaces w
  where w.handle = lower(p_handle) and w.profile_published;
$$;

create or replace function public.submit_intake(p_handle text, p_answers jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare ws uuid; form public.intake_forms;
begin
  select w.id into ws from public.workspaces w
   where w.handle = lower(p_handle) and w.profile_published;
  if ws is null then return false; end if;
  select * into form from public.intake_forms f where f.workspace_id = ws and f.published;
  if form.id is null then return false; end if;
  if pg_column_size(p_answers) > 20000 then raise exception 'Too long'; end if;
  insert into public.inbox_items (workspace_id, source, kind, from_name, from_email, subject, body, data)
  values (
    ws, 'practice_form', 'enquiry',
    left(p_answers ->> 'name', 120),
    nullif(left(p_answers ->> 'email', 200), '')::extensions.citext,
    'New coaching enquiry',
    left(p_answers ->> 'goal', 4000),
    p_answers
  );
  return true;
end $$;

grant execute on function public.get_public_profile(text) to anon, authenticated;
grant execute on function public.submit_intake(text, jsonb) to anon, authenticated;
revoke execute on function public.create_workspace(text, text) from anon;
revoke execute on function public.handle_available(text) from anon;
