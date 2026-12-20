-- Repeating payments: a client paying for a service every week, 4 weeks or month.
-- By card they run on the coach's Stripe account (stripe_subscription_id, kept in step by the webhook);
-- by bank transfer or another way, Practice issues each payment request on its due date (next_due_on).
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  client_id uuid references public.clients on delete set null,
  service_id uuid references public.services on delete set null,
  description text not null check (char_length(description) between 1 and 200),
  amount_pence integer not null check (amount_pence > 0),
  currency text not null default 'GBP',
  billing_interval text not null check (billing_interval in ('week', 'four_weeks', 'month')),
  method text not null check (method in ('stripe', 'bank', 'manual')),
  -- pending: a Stripe link sent, waiting for the first payment.
  status text not null default 'active' check (status in ('pending', 'active', 'paused', 'past_due', 'cancelled')),
  stripe_subscription_id text unique,
  next_due_on date,
  started_on date not null default current_date,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index subscriptions_workspace on public.subscriptions (workspace_id, status);
create index subscriptions_client on public.subscriptions (client_id);
create index subscriptions_due on public.subscriptions (next_due_on) where status = 'active' and method <> 'stripe';
create trigger subscriptions_touch before update on public.subscriptions
  for each row execute function public.touch_updated_at();

alter table public.subscriptions enable row level security;
create policy "members" on public.subscriptions for all
  using (public.is_member(workspace_id)) with check (public.is_member(workspace_id));

-- Each payment of a subscription is its own payment request. One per subscription per due date, so a
-- period is never requested twice.
alter table public.invoices add column subscription_id uuid references public.subscriptions on delete set null;
create index invoices_subscription on public.invoices (subscription_id);
create unique index invoices_subscription_due on public.invoices (subscription_id, due_on)
  where subscription_id is not null and due_on is not null;
