-- The coach chooses how clients sign their waiver: type their name and tap Sign, or draw a signature as well.
-- Changing it doesn't change the wording, so the version stays the same and nobody has to sign again.
alter table public.waivers add column draw_signature boolean not null default false;

-- As before, and it says which way to sign.
create or replace function public.get_shared_waiver(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'client', split_part(c.name, ' ', 1),
    'practice', w.name,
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

-- As before, and a drawing is needed when the coach asks for one.
create or replace function public.sign_shared_waiver(
  p_token uuid, p_version integer, p_signer text, p_signed_as text, p_answers jsonb, p_consent boolean,
  p_emergency_name text, p_emergency_phone text, p_signature text default null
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
  if v.draw_signature and p_signature is null then raise exception 'signature needed' using errcode = 'P0001'; end if;
  -- Only the lines the pad draws, so it's always safe to show.
  if p_signature is not null and (length(p_signature) > 30000 or p_signature !~ '^M[MLQ0-9 ]+$') then
    raise exception 'bad signature' using errcode = 'P0001';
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
                       'consent', case when kind = 'shared' then public.waiver_consent(practice) end)
      || case when p_signature is null then '{}'::jsonb else jsonb_build_object('signature', p_signature) end,
    kind, given,
    nullif(left(btrim(p_emergency_name), 120), ''), nullif(left(btrim(p_emergency_phone), 40), ''),
    kind = 'talk' or (kind = 'shared' and given @> '[{"yes": true}]'::jsonb)
  );
end
$$;
