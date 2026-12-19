-- The public profile: simple branding, and qualifications that Practice can verify.

-- 1. Branding, one set per practice. The defaults are the look profiles had before.
alter table public.workspaces
  add column profile_accent text not null default '#111111' check (profile_accent ~ '^#[0-9a-f]{6}$'),
  add column profile_background text not null default 'dots'
    check (profile_background in ('paper', 'dots', 'grid', 'tint', 'night')),
  add column profile_button_shape text not null default 'rounded' check (profile_button_shape in ('rounded', 'square')),
  add column profile_button_fill text not null default 'filled' check (profile_button_fill in ('filled', 'outline')),
  add column profile_font text not null default 'modern' check (profile_font in ('modern', 'classic', 'friendly'));

-- 2. Qualifications. The coach writes the details; only Practice's admins can mark one verified.
--    The certificate file and number are private: they're for the admin who checks them.
create table public.qualifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  position integer not null default 0,
  title text not null check (char_length(title) between 1 and 120),
  awarding_body text not null check (char_length(awarding_body) between 1 and 120),
  year integer check (year between 1950 and 2100),
  certificate_number text check (char_length(certificate_number) <= 80),
  register_url text check (register_url ~ '^https://' and char_length(register_url) <= 500),
  -- A file in the private "certificates" bucket, always under the practice's own folder.
  certificate_path text check (char_length(certificate_path) <= 300 and starts_with(certificate_path, workspace_id::text || '/')),
  published boolean not null default true,
  -- unverified → pending (the coach asked for a check) → verified or rejected (an admin looked).
  status text not null default 'unverified' check (status in ('unverified', 'pending', 'verified', 'rejected')),
  requested_at timestamptz,
  verified_method text check (verified_method in ('register', 'certificate')),
  reviewed_by uuid references auth.users on delete set null,
  reviewed_at timestamptz,
  review_note text check (char_length(review_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'verified' or (verified_method is not null and reviewed_at is not null))
);
create index qualifications_workspace on public.qualifications (workspace_id, position);
create index qualifications_pending on public.qualifications (requested_at) where status = 'pending';
create index qualifications_reviewed_by on public.qualifications (reviewed_by);
create trigger qualifications_touch before update on public.qualifications
  for each row execute function public.touch_updated_at();

alter table public.qualifications enable row level security;
create policy "members read" on public.qualifications for select using (public.is_member(workspace_id));
create policy "owners add" on public.qualifications for insert with check (public.is_owner(workspace_id));
create policy "owners change" on public.qualifications for update
  using (public.is_owner(workspace_id)) with check (public.is_owner(workspace_id));
create policy "owners remove" on public.qualifications for delete using (public.is_owner(workspace_id));

-- A coach can ask for a check or withdraw the request, never mark their own qualification verified.
-- Changing what was checked (the title, body, year, number, register link or certificate) takes
-- a verified or rejected qualification back to unverified. Admins review through
-- admin_review_qualification(), which runs as the table's owner and so isn't held to this.
create or replace function public.guard_qualification() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status <> 'pending' then new.status := 'unverified'; end if;
    new.requested_at := case when new.status = 'pending' then now() end;
    new.verified_method := null; new.reviewed_by := null; new.reviewed_at := null; new.review_note := null;
    return new;
  end if;

  new.verified_method := old.verified_method;
  new.reviewed_by := old.reviewed_by;
  new.reviewed_at := old.reviewed_at;
  new.review_note := old.review_note;
  new.requested_at := old.requested_at;

  if new.status not in ('unverified', 'pending') and new.status <> old.status then
    new.status := old.status;
  end if;

  if new.status in ('verified', 'rejected') and (
    new.title is distinct from old.title or new.awarding_body is distinct from old.awarding_body
    or new.year is distinct from old.year or new.certificate_number is distinct from old.certificate_number
    or new.register_url is distinct from old.register_url or new.certificate_path is distinct from old.certificate_path
  ) then
    new.status := 'unverified';
  end if;

  if new.status <> 'verified' then new.verified_method := null; end if;
  if new.status = 'unverified' then
    new.reviewed_by := null; new.reviewed_at := null; new.review_note := null; new.requested_at := null;
  end if;
  if new.status = 'pending' and old.status <> 'pending' then
    new.requested_at := now(); new.reviewed_by := null; new.reviewed_at := null; new.review_note := null;
  end if;
  return new;
end $$;

create trigger qualifications_guard before insert or update on public.qualifications
  for each row execute function public.guard_qualification();

-- Every admin decision, kept even after the coach edits the qualification or deletes it.
create table public.qualification_reviews (
  id uuid primary key default gen_random_uuid(),
  qualification_id uuid,
  workspace_id uuid references public.workspaces on delete cascade,
  title text not null,
  awarding_body text not null,
  decision text not null check (decision in ('verified', 'rejected', 'unverified')),
  method text check (method in ('register', 'certificate')),
  note text,
  reviewed_by uuid references auth.users on delete set null,
  reviewed_at timestamptz not null default now()
);
create index qualification_reviews_qualification on public.qualification_reviews (qualification_id);
create index qualification_reviews_workspace on public.qualification_reviews (workspace_id);
create index qualification_reviews_reviewed_by on public.qualification_reviews (reviewed_by);
alter table public.qualification_reviews enable row level security;
-- No policies: written and read only through the admin functions below.

-- Qualifications waiting for a check first (oldest request first), then the most recent decisions.
create or replace function public.admin_qualifications()
returns table (
  id uuid, practice text, handle text, title text, awarding_body text, year integer,
  certificate_number text, register_url text, certificate_path text, status text,
  requested_at timestamptz, verified_method text, reviewed_at timestamptz, reviewer text, review_note text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_platform_admin();
  return query
    select q.id, w.name, w.handle::text, q.title, q.awarding_body, q.year,
      q.certificate_number, q.register_url, q.certificate_path, q.status,
      q.requested_at, q.verified_method, q.reviewed_at, coalesce(p.full_name, u.email::text), q.review_note
    from public.qualifications q
    join public.workspaces w on w.id = q.workspace_id
    left join auth.users u on u.id = q.reviewed_by
    left join public.profiles p on p.id = q.reviewed_by
    where q.status = 'pending' or q.reviewed_at > now() - interval '90 days'
    order by (q.status <> 'pending'), q.requested_at, q.reviewed_at desc
    limit 200;
end $$;

-- An admin's decision: verified (with how it was checked), rejected (with a note for the coach),
-- or unverified to take a verification back.
create or replace function public.admin_review_qualification(p_id uuid, p_decision text, p_method text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  q public.qualifications;
  note text := nullif(left(trim(coalesce(p_note, '')), 500), '');
begin
  perform public.require_platform_admin();
  select * into q from public.qualifications where id = p_id for update;
  if q.id is null then raise exception 'qualification not found' using errcode = 'P0002'; end if;
  if p_decision not in ('verified', 'rejected', 'unverified') then
    raise exception 'unknown decision' using errcode = '22023';
  end if;
  if p_decision = 'verified' then
    if p_method = 'register' and q.register_url is null then
      raise exception 'no register link to check' using errcode = '22023';
    elsif p_method = 'certificate' and q.certificate_path is null then
      raise exception 'no certificate to check' using errcode = '22023';
    elsif p_method is null or p_method not in ('register', 'certificate') then
      raise exception 'say how it was checked' using errcode = '22023';
    end if;
  end if;

  update public.qualifications set
    status = p_decision,
    verified_method = case when p_decision = 'verified' then p_method end,
    reviewed_by = case when p_decision = 'unverified' then null else auth.uid() end,
    reviewed_at = case when p_decision = 'unverified' then null else now() end,
    review_note = case when p_decision = 'unverified' then null else note end,
    requested_at = case when p_decision = 'unverified' then null else requested_at end
  where id = p_id;

  insert into public.qualification_reviews (qualification_id, workspace_id, title, awarding_body, decision, method, note, reviewed_by)
  values (q.id, q.workspace_id, q.title, q.awarding_body, p_decision,
    case when p_decision = 'verified' then p_method end, note, auth.uid());
end $$;

revoke execute on function public.admin_qualifications(), public.admin_review_qualification(uuid, text, text, text)
  from public, anon;
grant execute on function public.admin_qualifications(), public.admin_review_qualification(uuid, text, text, text)
  to authenticated;
revoke execute on function public.guard_qualification() from public, anon, authenticated;

-- 3. The public profile now carries the branding and the published qualifications.
--    Only what the page shows: never the certificate file, its number, or who reviewed it.
create or replace function public.get_public_profile(p_handle text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', w.name, 'handle', w.handle, 'logo_url', w.logo_url, 'headline', w.headline,
    'bio', w.bio, 'location', w.location, 'specialisms', w.specialisms, 'links', w.links,
    'booking_url', w.booking_url, 'currency', w.currency,
    'theme', jsonb_build_object(
      'accent', w.profile_accent, 'background', w.profile_background,
      'button_shape', w.profile_button_shape, 'button_fill', w.profile_button_fill, 'font', w.profile_font),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object('name', s.name, 'description', s.description,
        'price_pence', s.price_pence, 'billing_interval', s.billing_interval) order by s.position)
        from public.services s where s.workspace_id = w.id and s.published), '[]'::jsonb),
    'qualifications', coalesce((
      select jsonb_agg(jsonb_build_object('title', q.title, 'awarding_body', q.awarding_body, 'year', q.year,
        'register_url', q.register_url, 'verified', q.status = 'verified',
        'verified_method', case when q.status = 'verified' then q.verified_method end,
        'verified_at', case when q.status = 'verified' then q.reviewed_at end) order by q.position)
        from public.qualifications q where q.workspace_id = w.id and q.published), '[]'::jsonb),
    'form', (
      select jsonb_build_object('title', f.title, 'intro', f.intro, 'fields', f.fields,
        'success_message', f.success_message)
        from public.intake_forms f where f.workspace_id = w.id and f.published)
  )
  from public.workspaces w
  where w.handle = lower(p_handle) and w.profile_published;
$$;

-- 4. Certificates: a private bucket. The practice's own members and Practice's admins can open them.
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('certificates', 'certificates', false, 4194304, array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
    on conflict (id) do nothing;

    create policy "members add certificates" on storage.objects for insert to authenticated
      with check (bucket_id = 'certificates' and public.is_owner(((storage.foldername(name))[1])::uuid));
    create policy "members read certificates" on storage.objects for select to authenticated
      using (bucket_id = 'certificates' and (public.is_member(((storage.foldername(name))[1])::uuid) or public.is_platform_admin()));
    create policy "owners remove certificates" on storage.objects for delete to authenticated
      using (bucket_id = 'certificates' and public.is_owner(((storage.foldername(name))[1])::uuid));
  end if;
end $$;
