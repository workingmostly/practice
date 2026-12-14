-- Profile photos and logos shown on public pages. Files live under <workspace id>/.
-- (Guarded so the local test database, which has no storage schema, can still run every migration.)
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('public-images', 'public-images', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
    on conflict (id) do nothing;

    create policy "members add workspace images" on storage.objects for insert to authenticated
      with check (bucket_id = 'public-images' and public.is_member(((storage.foldername(name))[1])::uuid));
    create policy "members remove workspace images" on storage.objects for delete to authenticated
      using (bucket_id = 'public-images' and public.is_member(((storage.foldername(name))[1])::uuid));
  end if;
end $$;
