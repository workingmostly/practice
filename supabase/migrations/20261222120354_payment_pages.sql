-- A page of its own for every payment request, /pay/<pay_token>, where the client pays by card or Apple
-- Pay (on the coach's Stripe account) or sees the practice's bank details.
alter table public.invoices
  add column pay_token uuid not null unique default gen_random_uuid(),
  -- How the client can pay on the page. None: a payment recorded by hand, or a renewal Stripe takes itself.
  add column ways text[] not null default '{}' check (ways <@ array['card', 'bank']),
  -- The Stripe Checkout Session the page is using, so a request never has two that could both be paid.
  add column checkout_session_id text,
  -- The client says they've sent the transfer. The coach still checks, and marks it paid.
  add column transfer_sent_at timestamptz;

update public.invoices set ways = '{bank}' where kind = 'bank_transfer';

-- What the page shows. Once a request is paid or cancelled, the bank details are no longer given out.
create function public.get_payment_request(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'practice', jsonb_build_object('name', w.name, 'logo_url', w.logo_url),
    'description', i.description,
    'amount_pence', i.amount_pence,
    'currency', i.currency,
    'status', i.status,
    'due_on', i.due_on,
    'interval', s.billing_interval,
    'card', 'card' = any (i.ways) and i.status in ('open', 'failed') and coalesce(a.charges_enabled, false),
    'bank', case when 'bank' = any (i.ways) and i.status in ('open', 'failed') and b.workspace_id is not null then
      jsonb_build_object('kind', b.kind, 'account_name', b.account_name, 'sort_code', b.sort_code,
        'account_number', b.account_number, 'iban', b.iban, 'bic', b.bic, 'bank_id', b.bank_id) end,
    'reference', i.reference,
    'transfer_sent', i.transfer_sent_at is not null
  )
  from public.invoices i
  join public.workspaces w on w.id = i.workspace_id
  left join public.subscriptions s on s.id = i.subscription_id
  left join public.stripe_accounts a on a.workspace_id = i.workspace_id
  left join public.bank_accounts b on b.workspace_id = i.workspace_id
  where i.pay_token = p_token and i.ways <> '{}' and i.status <> 'draft'
$$;
grant execute on function public.get_payment_request(uuid) to anon, authenticated;

-- "I've sent it": the only thing the link can change, and only once.
create function public.mark_transfer_sent(p_token uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.invoices set transfer_sent_at = now()
  where pay_token = p_token and 'bank' = any (ways) and status in ('open', 'failed') and transfer_sent_at is null;
  return found;
end $$;
grant execute on function public.mark_transfer_sent(uuid) to anon, authenticated;
