-- Tokens for connected accounts (Google first) live in Supabase Vault; integrations.secret_id points at
-- the secret. Only the server, with the secret key, can call these: never anyone signed in.

-- Connects (or reconnects) a provider: stores the token payload and marks it connected.
create or replace function public.store_integration_secret(
  p_workspace uuid, p_provider text, p_secret text, p_label text, p_scopes text[]
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  existing uuid;
begin
  select secret_id into existing from public.integrations where workspace_id = p_workspace and provider = p_provider;
  if existing is not null and exists (select 1 from vault.secrets where id = existing) then
    perform vault.update_secret(existing, p_secret);
  else
    existing := vault.create_secret(p_secret, 'integration:' || p_workspace || ':' || p_provider || ':' || gen_random_uuid());
  end if;
  insert into public.integrations (workspace_id, provider, status, account_label, scopes, secret_id, last_error)
  values (p_workspace, p_provider, 'connected', p_label, coalesce(p_scopes, '{}'), existing, null)
  on conflict (workspace_id, provider) do update
    set status = 'connected', account_label = excluded.account_label, scopes = excluded.scopes,
        secret_id = excluded.secret_id, last_error = null;
end $$;

-- The token payload, for the server to call the provider with.
create or replace function public.read_integration_secret(p_workspace uuid, p_provider text)
returns text
language sql stable security definer set search_path = '' as $$
  select s.decrypted_secret from public.integrations i
  join vault.decrypted_secrets s on s.id = i.secret_id
  where i.workspace_id = p_workspace and i.provider = p_provider;
$$;

-- Disconnects: deletes the secret and returns it once, so the server can revoke it with the provider.
create or replace function public.drop_integration_secret(p_workspace uuid, p_provider text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  sid uuid;
  payload text;
begin
  select secret_id into sid from public.integrations where workspace_id = p_workspace and provider = p_provider;
  if sid is not null then
    select decrypted_secret into payload from vault.decrypted_secrets where id = sid;
    delete from vault.secrets where id = sid;
  end if;
  update public.integrations set status = 'disconnected', secret_id = null, account_label = null, sync_state = '{}'::jsonb
  where workspace_id = p_workspace and provider = p_provider;
  return payload;
end $$;

-- A deleted workspace takes its secrets with it.
create or replace function public.integrations_drop_secret() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.secret_id is not null then delete from vault.secrets where id = old.secret_id; end if;
  return old;
end $$;
create trigger integrations_drop_secret after delete on public.integrations
  for each row execute function public.integrations_drop_secret();

revoke all on function public.store_integration_secret(uuid, text, text, text, text[]) from public, anon, authenticated;
revoke all on function public.read_integration_secret(uuid, text) from public, anon, authenticated;
revoke all on function public.drop_integration_secret(uuid, text) from public, anon, authenticated;
revoke all on function public.integrations_drop_secret() from public, anon, authenticated;
grant execute on function public.store_integration_secret(uuid, text, text, text, text[]) to service_role;
grant execute on function public.read_integration_secret(uuid, text) to service_role;
grant execute on function public.drop_integration_secret(uuid, text) to service_role;
