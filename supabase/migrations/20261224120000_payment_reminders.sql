-- When the coach last sent a reminder about an unpaid request, so nobody is chased twice in a day.
alter table public.invoices add column reminded_at timestamptz;
