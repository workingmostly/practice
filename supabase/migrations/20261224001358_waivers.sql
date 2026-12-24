-- Waivers: health questions, an agreement about the risks, and a signature, from one private link per client.
--
-- What UK law means for how this works:
--   * Consumer Rights Act 2015, s.65: a business can't exclude liability for death or injury caused by its
--     negligence. So every waiver ends with waiver_rights(), which coaches can't edit or remove.
--   * UK GDPR, Art. 9: health answers need explicit consent, separate from the agreement and as easy to withdraw
--     as to give. So consent is its own tick, there's another way to do it (talk it through with the coach
--     instead), and the client can withdraw from the same link.
--   * Either may need proving later. So each signature keeps a copy of exactly what was shown, dated by the
--     server, and nobody can edit it afterwards.

-- 1. The practice's wording. No row until the coach has read it and chosen to use it.
create table public.waivers (
  workspace_id uuid primary key references public.workspaces on delete cascade,
  agreement text not null check (char_length(btrim(agreement)) between 1 and 10000),
  questions jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) <= 30), -- [{ id, text }]
  version integer not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.waivers enable row level security;
create policy "members" on public.waivers for all
  using (public.is_member(workspace_id)) with check (public.is_member(workspace_id));

create function public.waivers_version() returns trigger language plpgsql set search_path = '' as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end
$$;
create trigger waivers_version before update on public.waivers
  for each row when (old.agreement is distinct from new.agreement or old.questions is distinct from new.questions)
  execute function public.waivers_version();

-- 2. Each client's link, /s/<waiver_token>. Separate from their other links, as it's the most private.
alter table public.clients add column waiver_token uuid not null default gen_random_uuid();
create unique index clients_waiver_token on public.clients (waiver_token);

-- 3. What was signed. Members can read these but there's deliberately no policy to add or change one:
--    that only happens through the functions below.
create table public.signed_waivers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  client_id uuid not null references public.clients on delete cascade,
  signed_at timestamptz not null default now(),
  signer_name text not null check (char_length(signer_name) between 2 and 120),
  -- For someone under 18: their parent or guardian signs.
  signed_as text not null check (signed_as in ('self', 'guardian')),
  document jsonb not null, -- { version, practice, client, agreement, rights, party, questions, consent }, as shown
  -- shared: answered. talk: they'd rather talk it through. withdrawn: answers deleted at their request. none: nothing asked.
  health text not null check (health in ('shared', 'talk', 'withdrawn', 'none')),
  answers jsonb, -- [{ id, text, yes, detail }]
  withdrawn_at timestamptz,
  emergency_name text check (char_length(emergency_name) <= 120),
  emergency_phone text check (char_length(emergency_phone) <= 40),
  -- Something for the coach to follow up before training them, and when they did.
  needs_review boolean not null default false,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users on delete set null,
  check (answers is null or health = 'shared')
);
create index signed_waivers_client on public.signed_waivers (client_id, signed_at desc);
create index signed_waivers_workspace on public.signed_waivers (workspace_id, signed_at desc);
create index signed_waivers_reviewer on public.signed_waivers (reviewed_by);
alter table public.signed_waivers enable row level security;
create policy "members read" on public.signed_waivers for select using (public.is_member(workspace_id));

-- 4. The parts coaches can't change. lib/waivers.ts has the same words for the preview; a test keeps them matching.
create function public.waiver_rights(p_practice text) returns text language sql immutable set search_path = '' as $$
  select 'Nothing in this agreement limits ' || p_practice || '’s responsibility if their negligence causes injury or death, or takes away your legal rights as a consumer.'
$$;
-- Who it's between: the client and their coach, never us.
create function public.waiver_party(p_practice text) returns text language sql immutable set search_path = '' as $$
  select 'This is between you and ' || p_practice || '. It’s sent using an app called Practice, which isn’t part of this agreement and doesn’t provide or check your coaching.'
$$;
create function public.waiver_consent(p_practice text) returns text language sql immutable set search_path = '' as $$
  select 'I agree to ' || p_practice || ' storing the health information I’ve given here in Practice, the app they use, and using it to coach me safely. I can withdraw this at any time from this link.'
$$;

-- 5. What the link shows. Never the health answers: links get forwarded, and phones get borrowed.
create function public.get_shared_waiver(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'client', split_part(c.name, ' ', 1),
    'practice', w.name,
    'version', v.version,
    'agreement', v.agreement,
    'questions', v.questions,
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

-- 6. Sign it. p_version is the version they read: if the coach has changed it since, they need to read it again.
--    p_answers is { question id: { yes, detail } }, or null if they'd rather talk about their health.
create function public.sign_shared_waiver(
  p_token uuid, p_version integer, p_signer text, p_signed_as text, p_answers jsonb, p_consent boolean,
  p_emergency_name text, p_emergency_phone text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.clients;
  v public.waivers;
  practice text;
  kind text;
  given jsonb;
begin
  -- Locks the client, so tapping Sign twice can't get past the limit below.
  select * into c from public.clients where waiver_token = p_token and status <> 'archived' for update;
  if c.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into v from public.waivers where workspace_id = c.workspace_id;
  if v.workspace_id is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if v.version is distinct from p_version then raise exception 'wording changed' using errcode = 'P0001'; end if;
  if (select count(*) from public.signed_waivers where client_id = c.id and signed_at > now() - interval '1 day') >= 10 then
    raise exception 'too many today' using errcode = 'P0001';
  end if;
  select name into practice from public.workspaces where id = c.workspace_id;

  if jsonb_array_length(v.questions) = 0 then
    kind := 'none';
  elsif p_answers is null then
    kind := 'talk';
  else
    if p_consent is not true then raise exception 'consent needed' using errcode = 'P0001'; end if;
    if exists (select 1 from jsonb_array_elements(v.questions) q
               where jsonb_typeof(p_answers -> (q ->> 'id') -> 'yes') is distinct from 'boolean') then
      raise exception 'question missed' using errcode = 'P0001';
    end if;
    kind := 'shared';
    select jsonb_agg(jsonb_build_object(
      'id', q ->> 'id', 'text', q ->> 'text', 'yes', p_answers -> (q ->> 'id') -> 'yes',
      'detail', case when (p_answers -> (q ->> 'id') ->> 'yes')::boolean
                     then nullif(left(btrim(p_answers -> (q ->> 'id') ->> 'detail'), 1000), '') end
    ) order by n) into given from jsonb_array_elements(v.questions) with ordinality as t(q, n);
  end if;

  insert into public.signed_waivers (workspace_id, client_id, signer_name, signed_as, document, health, answers,
                                     emergency_name, emergency_phone, needs_review)
  values (
    c.workspace_id, c.id, btrim(p_signer), p_signed_as,
    jsonb_build_object('version', v.version, 'practice', practice, 'client', c.name, 'agreement', v.agreement,
                       'rights', public.waiver_rights(practice), 'party', public.waiver_party(practice), 'questions', v.questions,
                       'consent', case when kind = 'shared' then public.waiver_consent(practice) end),
    kind, given,
    nullif(left(btrim(p_emergency_name), 120), ''), nullif(left(btrim(p_emergency_phone), 40), ''),
    kind = 'talk' or (kind = 'shared' and given @> '[{"yes": true}]'::jsonb)
  );
end
$$;

-- 7. Withdraw consent: every health answer they've ever given goes, and the coach is told. That they signed stays.
create function public.withdraw_shared_waiver(p_token uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.signed_waivers s
    set answers = null, health = 'withdrawn', withdrawn_at = now(), needs_review = true, reviewed_at = null, reviewed_by = null
    from public.clients c
    where c.id = s.client_id and c.waiver_token = p_token and c.status <> 'archived' and s.health = 'shared';
  return found;
end
$$;

-- 8. The coach has talked it through with them.
create function public.review_waiver(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.signed_waivers set needs_review = false, reviewed_at = now(), reviewed_by = (select auth.uid())
    where id = p_id and needs_review and public.is_member(workspace_id);
  return found;
end
$$;

revoke execute on function public.get_shared_waiver(uuid) from public;
revoke execute on function public.sign_shared_waiver(uuid, integer, text, text, jsonb, boolean, text, text) from public;
revoke execute on function public.withdraw_shared_waiver(uuid) from public;
revoke execute on function public.review_waiver(uuid) from public, anon;
grant execute on function public.get_shared_waiver(uuid) to anon, authenticated;
grant execute on function public.sign_shared_waiver(uuid, integer, text, text, jsonb, boolean, text, text) to anon, authenticated;
grant execute on function public.withdraw_shared_waiver(uuid) to anon, authenticated;
grant execute on function public.review_waiver(uuid) to authenticated;
