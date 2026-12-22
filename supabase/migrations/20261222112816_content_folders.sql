-- Folders of content, shared with clients as one thing.
--
-- 1. A folder, what's in it, and who it's shared with. Content can be in any number of folders.
create table public.content_folders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text check (char_length(description) <= 500),
  created_at timestamptz not null default now()
);
create index content_folders_workspace on public.content_folders (workspace_id, created_at desc);

create table public.content_folder_items (
  workspace_id uuid not null references public.workspaces on delete cascade,
  folder_id uuid not null references public.content_folders on delete cascade,
  content_id uuid not null references public.content_items on delete cascade,
  added_at timestamptz not null default now(),
  primary key (folder_id, content_id)
);
create index content_folder_items_content on public.content_folder_items (content_id);
create index content_folder_items_workspace on public.content_folder_items (workspace_id);

-- Each client gets their own private link, /f/<share_token>, so sharing can be stopped one client at a time.
create table public.content_folder_shares (
  workspace_id uuid not null references public.workspaces on delete cascade,
  folder_id uuid not null references public.content_folders on delete cascade,
  client_id uuid not null references public.clients on delete cascade,
  share_token uuid not null unique default gen_random_uuid(),
  shared_at timestamptz not null default now(),
  primary key (folder_id, client_id)
);
create index content_folder_shares_client on public.content_folder_shares (client_id);
create index content_folder_shares_workspace on public.content_folder_shares (workspace_id);

-- 2. Members of the practice only, and only joining up their own folders, content and clients.
alter table public.content_folders enable row level security;
create policy "members" on public.content_folders for all
  using (public.is_member(workspace_id)) with check (public.is_member(workspace_id));

alter table public.content_folder_items enable row level security;
create policy "members" on public.content_folder_items for all
  using (public.is_member(workspace_id))
  with check (
    public.is_member(workspace_id)
    and exists (select 1 from public.content_folders f where f.id = folder_id and f.workspace_id = content_folder_items.workspace_id)
    and exists (select 1 from public.content_items i where i.id = content_id and i.workspace_id = content_folder_items.workspace_id)
  );

alter table public.content_folder_shares enable row level security;
create policy "members" on public.content_folder_shares for all
  using (public.is_member(workspace_id))
  with check (
    public.is_member(workspace_id)
    and exists (select 1 from public.content_folders f where f.id = folder_id and f.workspace_id = content_folder_shares.workspace_id)
    and exists (select 1 from public.clients c where c.id = client_id and c.workspace_id = content_folder_shares.workspace_id)
  );

-- 3. The client's folder link: what's in the folder now, and the practice's name and look. Nothing once
--    it's no longer shared with them. The coach's tags stay private.
create function public.get_shared_folder(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'client', split_part(c.name, ' ', 1),
    'practice', jsonb_build_object('name', w.name, 'logo_url', w.logo_url, 'accent', w.profile_accent),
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
grant execute on function public.get_shared_folder(uuid) to anon, authenticated;
