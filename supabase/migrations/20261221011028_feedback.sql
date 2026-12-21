-- Messages coaches send from the app: product feedback, or asking for help. Coaches can send them and see
-- their own; Practice's admins read them all.
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  workspace_id uuid references public.workspaces on delete set null,
  kind text not null check (kind in ('feedback', 'support')),
  message text not null check (char_length(message) between 1 and 5000),
  page text check (char_length(page) <= 300),
  created_at timestamptz not null default now()
);
create index feedback_created on public.feedback (created_at desc);
alter table public.feedback enable row level security;
create policy "send your own" on public.feedback for insert to authenticated
  with check (user_id = auth.uid() and (workspace_id is null or public.is_member(workspace_id)));
create policy "see your own" on public.feedback for select to authenticated
  using (user_id = auth.uid() or public.is_platform_admin());
