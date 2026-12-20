-- Bank details a practice gives clients who pay by bank transfer instead of through Stripe.
-- A UK sort code and account number, or an IBAN. bank_id is the bank we recognised from them, for
-- its name and logo. Everyone in the practice can read them (to send them); only the owner changes them.
create table public.bank_accounts (
  workspace_id uuid primary key references public.workspaces on delete cascade,
  kind text not null check (kind in ('uk', 'iban')),
  account_name text not null check (char_length(account_name) between 1 and 70),
  sort_code text check (sort_code ~ '^\d{6}$'),
  account_number text check (account_number ~ '^\d{8}$'),
  iban text check (iban ~ '^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$'),
  bic text check (bic ~ '^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$'),
  bank_id text,
  updated_at timestamptz not null default now(),
  check (kind = 'uk' and sort_code is not null and account_number is not null and iban is null
      or kind = 'iban' and iban is not null and sort_code is null and account_number is null)
);
create trigger bank_accounts_touch before update on public.bank_accounts
  for each row execute function public.touch_updated_at();

alter table public.bank_accounts enable row level security;
create policy "members read" on public.bank_accounts for select using (public.is_member(workspace_id));
create policy "owners add" on public.bank_accounts for insert with check (public.is_owner(workspace_id));
create policy "owners change" on public.bank_accounts for update
  using (public.is_owner(workspace_id)) with check (public.is_owner(workspace_id));
create policy "owners remove" on public.bank_accounts for delete using (public.is_owner(workspace_id));

-- A request paid by bank transfer, with the reference the client puts on the payment.
alter table public.invoices drop constraint invoices_kind_check;
alter table public.invoices add constraint invoices_kind_check
  check (kind in ('payment_link', 'invoice', 'manual', 'bank_transfer'));
alter table public.invoices add column reference text check (char_length(reference) <= 18);
