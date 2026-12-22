-- Two-way Google Calendar sync. The server (secret key) does the talking to Google; these keep the
-- database side of each step atomic. google_calendar_id is the Google address an event is linked to, so
-- connecting a different account never confuses the two.

alter table public.events
  -- Changed in Practice and not yet saved to Google: pushed at once, and retried by the next sync.
  add column google_dirty boolean not null default false,
  -- The Meet link: none, create (wanted), linked (from Google) or remove (taken off in Practice).
  add column google_meet text not null default 'none' check (google_meet in ('none', 'create', 'linked', 'remove')),
  -- When Google last changed it, so changes that arrive out of order can't undo newer ones.
  add column google_updated_at timestamptz;
create index events_google_dirty on public.events (workspace_id) where google_dirty;

-- Saves a refreshed token. Only ever updates: a refresh that finishes after disconnecting must not bring it back.
create or replace function public.refresh_integration_secret(p_workspace uuid, p_provider text, p_secret text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  sid uuid;
begin
  select secret_id into sid from public.integrations
   where workspace_id = p_workspace and provider = p_provider and status = 'connected' for update;
  if sid is not null then perform vault.update_secret(sid, p_secret); end if;
end $$;

-- Merges into sync_state in one step, so the sync and the webhook renewal can't overwrite each other.
create or replace function public.merge_sync_state(p_workspace uuid, p_provider text, p_patch jsonb)
returns void
language sql security definer set search_path = '' as $$
  update public.integrations set sync_state = sync_state || p_patch
   where workspace_id = p_workspace and provider = p_provider and status = 'connected';
$$;

-- Before the first sync of a connection. Events linked to another Google account become ordinary Practice
-- events, and everything still to come is queued for Google.
create or replace function public.prepare_google_events(p_workspace uuid, p_account text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.integrations set sync_state = '{}'::jsonb where workspace_id = p_workspace and provider = 'google';
  update public.events
     set google_calendar_id = null, google_event_id = null, google_etag = null, google_updated_at = null,
         google_meet = 'none', source = 'practice'
   where workspace_id = p_workspace and google_event_id is not null and google_calendar_id is distinct from p_account;
  update public.events set google_dirty = (status <> 'cancelled' and ends_at > now())
   where workspace_id = p_workspace and google_event_id is null
     and google_dirty is distinct from (status <> 'cancelled' and ends_at > now());
end $$;

-- Disconnecting: events that only came from Google go. Any the coach used here (a client, a type, notes or a
-- check-in) stay, and so does everything Practice put in Google.
create or replace function public.forget_google_events(p_workspace uuid)
returns void
language sql security definer set search_path = '' as $$
  delete from public.events e
   where e.workspace_id = p_workspace and e.source = 'google'
     and e.client_id is null and e.kind = 'other' and e.notes is null
     and not exists (select 1 from public.check_ins c where c.event_id = e.id);
$$;

-- Applies what Google sent, in one transaction. p_events: [{ id, cancelled, updated, etag, title, starts_at,
-- ends_at, all_day, location, meet_url, video_link }]. New events are only added inside the window. p_full means p_events
-- is everything in the window, so linked events missing from it have gone from Google.
-- Events with a change waiting to go to Google are left alone: the coach's change wins.
create or replace function public.apply_google_events(
  p_workspace uuid, p_account text, p_events jsonb, p_from timestamptz, p_to timestamptz,
  p_full boolean default false, p_started timestamptz default now()
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  g record;
  gone uuid[] := '{}';
  more uuid[];
begin
  -- Holds off disconnecting until this is done; does nothing if it already happened.
  perform 1 from public.integrations
    where workspace_id = p_workspace and provider = 'google' and status = 'connected' for update;
  if not found then return; end if;

  for g in
    select * from jsonb_to_recordset(p_events) as x(
      id text, cancelled boolean, updated timestamptz, etag text, title text, starts_at timestamptz,
      ends_at timestamptz, all_day boolean, location text, meet_url text, video_link text)
  loop
    if g.cancelled then
      -- A deleted series takes its occurrences (<series id>_<date>) with it.
      select coalesce(array_agg(e.id), '{}') into more from public.events e
       where e.workspace_id = p_workspace and e.google_calendar_id = p_account and not e.google_dirty
         and (e.google_event_id = g.id
              or (starts_with(e.google_event_id, g.id || '_')
                  and substr(e.google_event_id, length(g.id) + 2) ~ '^[0-9]{8}(T[0-9]{6}Z)?$'))
         and (g.updated is null or e.google_updated_at is null or g.updated >= e.google_updated_at);
      gone := gone || more;
      continue;
    end if;

    update public.events e set
        title = g.title, starts_at = g.starts_at, ends_at = g.ends_at, all_day = g.all_day,
        -- Practice puts a video link that isn't Meet in Google's location: don't read it back as a place.
        location = case when g.location = e.meet_url then null else g.location end,
        meet_url = case when g.meet_url is not null then g.meet_url
                        when g.video_link is not null then g.video_link
                        when e.google_meet = 'linked' then null else e.meet_url end,
        google_meet = case when g.meet_url is not null then 'linked'
                           when g.video_link is not null then 'none'
                           when e.google_meet = 'linked' then 'none' else e.google_meet end,
        status = 'confirmed', google_etag = g.etag, google_updated_at = g.updated
     where e.workspace_id = p_workspace and e.google_event_id = g.id and not e.google_dirty
       and (g.updated is null or e.google_updated_at is null or g.updated >= e.google_updated_at);

    if g.starts_at < p_to and g.ends_at > p_from then
      insert into public.events (workspace_id, kind, title, starts_at, ends_at, all_day, location, meet_url,
        source, google_calendar_id, google_event_id, google_etag, google_updated_at, google_meet)
      select p_workspace, 'other', g.title, g.starts_at, g.ends_at, g.all_day, g.location, coalesce(g.meet_url, g.video_link),
        'google', p_account, g.id, g.etag, g.updated, case when g.meet_url is null then 'none' else 'linked' end
      -- One Practice has just created in Google, whose link isn't saved here yet, isn't new.
      where not exists (select 1 from public.events e
                         where e.workspace_id = p_workspace and replace(e.id::text, '-', '') = g.id)
      on conflict (workspace_id, google_event_id) where google_event_id is not null do nothing;
    end if;
  end loop;

  if p_full then
    select coalesce(array_agg(e.id), '{}') into more from public.events e
     where e.workspace_id = p_workspace and e.google_calendar_id = p_account and e.google_event_id is not null
       and not e.google_dirty and e.status <> 'cancelled'
       and e.starts_at < p_to and e.ends_at > p_from
       and e.updated_at < p_started - interval '1 minute'
       and not exists (select 1 from jsonb_array_elements(p_events) x where x ->> 'id' = e.google_event_id);
    gone := gone || more;
  end if;

  -- Gone from Google: plain imports are deleted; anything used in Practice is kept as cancelled.
  delete from public.events e
   where e.id = any(gone) and e.source = 'google' and e.client_id is null and e.kind = 'other' and e.notes is null
     and not exists (select 1 from public.check_ins c where c.event_id = e.id);
  update public.events set status = 'cancelled' where id = any(gone) and status <> 'cancelled';
  update public.check_ins set status = 'missed' where event_id = any(gone) and status = 'upcoming';

  -- Check-ins move with their event.
  update public.check_ins c set scheduled_at = e.starts_at
    from public.events e
   where c.event_id = e.id and e.workspace_id = p_workspace and c.status = 'upcoming'
     and e.status <> 'cancelled' and c.scheduled_at is distinct from e.starts_at;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'refresh_integration_secret(uuid, text, text)', 'merge_sync_state(uuid, text, jsonb)',
    'prepare_google_events(uuid, text)', 'forget_google_events(uuid)',
    'apply_google_events(uuid, text, jsonb, timestamptz, timestamptz, boolean, timestamptz)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
