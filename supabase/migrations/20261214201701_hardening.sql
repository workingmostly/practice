-- Fixes from Supabase's database advisors after the first deploy.

-- 1. Pin the search path on the updated_at trigger function.
alter function public.touch_updated_at() set search_path = '';

-- 2. Functions are executable by PUBLIC by default. Lock down the ones that aren't part of the API.
--    The sign-up trigger runs on its own; nobody should call it directly.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
--    Onboarding helpers: signed-in users only.
revoke execute on function public.create_workspace(text, text) from public, anon;
revoke execute on function public.handle_available(text) from public, anon;
grant execute on function public.create_workspace(text, text) to authenticated;
grant execute on function public.handle_available(text) to authenticated;
--    is_member / is_owner stay callable: every RLS policy runs them as the caller, and they
--    only answer "am I a member of this workspace?" for the caller (always false when signed out).
--    get_public_profile / submit_intake are the public profile page and enquiry form, by design.

-- 3. Indexes for foreign keys that had none.
create index client_nutrition_workspace on public.client_nutrition (workspace_id);
create index client_programs_workspace on public.client_programs (workspace_id);
create index content_shares_workspace on public.content_shares (workspace_id);
create index inbox_items_client on public.inbox_items (client_id);
create index invoices_service on public.invoices (service_id);
create index program_days_workspace on public.program_days (workspace_id);
create index program_exercises_workspace on public.program_exercises (workspace_id);
create index tasks_client on public.tasks (client_id);

-- 4. One read policy on workspace_members instead of two overlapping ones.
drop policy "owners manage members" on public.workspace_members;
create policy "owners add members" on public.workspace_members for insert
  with check (public.is_owner(workspace_id));
create policy "owners change members" on public.workspace_members for update
  using (public.is_owner(workspace_id)) with check (public.is_owner(workspace_id));
create policy "owners remove members" on public.workspace_members for delete
  using (public.is_owner(workspace_id));
