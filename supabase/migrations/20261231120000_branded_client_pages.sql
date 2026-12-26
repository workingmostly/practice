-- Payment pages, waivers and shared folders take on the look the coach picked for their profile, and a payment
-- page can carry a short note from the coach.
alter table public.workspaces add column payment_note text check (char_length(payment_note) <= 300);

-- The parts of the look those pages use. Only read by the functions below.
create function public.practice_look(w public.workspaces) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('appearance', w.profile_appearance, 'accent', w.profile_accent, 'button_shape', w.profile_button_shape,
    'button_fill', w.profile_button_fill, 'font', w.profile_font, 'page_color', w.profile_page_color)
$$;
revoke all on function public.practice_look(public.workspaces) from public, anon, authenticated;

create or replace function public.get_payment_request(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'practice', jsonb_build_object('name', w.name, 'logo_url', w.logo_url),
    'theme', public.practice_look(w),
    'note', case when i.status in ('open', 'failed') then w.payment_note end,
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

create or replace function public.get_shared_waiver(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'client', split_part(c.name, ' ', 1),
    'practice', w.name,
    'logo_url', w.logo_url,
    'theme', public.practice_look(w),
    'version', v.version,
    'agreement', v.agreement,
    'questions', v.questions,
    'draw', v.draw_signature,
    'rights', public.waiver_rights(w.name),
    'party', public.waiver_party(w.name),
    'consent', public.waiver_consent(w.name),
    'signed', (
      select jsonb_build_object('at', s.signed_at, 'name', s.signer_name, 'health', s.health,
                                'agreement', s.document ->> 'agreement', 'rights', s.document ->> 'rights', 'party', s.document ->> 'party')
      from public.signed_waivers s where s.client_id = c.id order by s.signed_at desc, s.id limit 1
    )
  )
  from public.clients c
  join public.workspaces w on w.id = c.workspace_id
  join public.waivers v on v.workspace_id = w.id
  where c.waiver_token = p_token and c.status <> 'archived'
$$;

create or replace function public.get_shared_folder(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'client', split_part(c.name, ' ', 1),
    'practice', jsonb_build_object('name', w.name, 'logo_url', w.logo_url),
    'theme', public.practice_look(w),
    'folder', jsonb_build_object('name', f.name, 'description', f.description),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'url', i.url, 'title', i.title, 'description', i.description,
        'thumbnail_url', i.thumbnail_url, 'provider', i.provider, 'kind', i.kind
      ) order by fi.added_at, i.title)
      from public.content_folder_items fi
      join public.content_items i on i.id = fi.content_id and i.workspace_id = f.workspace_id
      where fi.folder_id = f.id
    ), '[]'::jsonb)
  )
  from public.content_folder_shares s
  join public.content_folders f on f.id = s.folder_id and f.workspace_id = s.workspace_id
  join public.clients c on c.id = s.client_id and c.workspace_id = s.workspace_id
  join public.workspaces w on w.id = s.workspace_id
  where s.share_token = p_token
$$;
