/**
 * An in-process Postgres (PGlite) with the bits of Supabase our migrations rely on:
 * the auth schema and auth.uid(), the anon/authenticated roles and the extensions schema.
 * Lets us run every migration and test Row Level Security without Docker or a cloud project.
 */
import { PGlite } from "@electric-sql/pglite"
import { citext } from "@electric-sql/pglite/contrib/citext"
import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"

const MIGRATIONS = path.resolve(import.meta.dirname, "../../../supabase/migrations")

const SUPABASE_STUB = `
  create schema if not exists extensions;
  create schema if not exists auth;
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create table auth.users (
    id uuid primary key,
    email text,
    raw_user_meta_data jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    email_confirmed_at timestamptz,
    last_sign_in_at timestamptz
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  -- Supabase Vault, in plain text: the same functions and views, without the encryption.
  create schema if not exists vault;
  create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text not null);
  create view vault.decrypted_secrets as select id, name, secret, secret as decrypted_secret from vault.secrets;
  create function vault.create_secret(new_secret text, new_name text default null) returns uuid language sql as $$
    insert into vault.secrets (secret, name) values (new_secret, new_name) returning id
  $$;
  create function vault.update_secret(secret_id uuid, new_secret text) returns void language sql as $$
    update vault.secrets set secret = new_secret where id = secret_id
  $$;
  grant usage on schema public, extensions, auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`

export async function createTestDb() {
  const db = await PGlite.create({ extensions: { citext } })
  await db.exec(SUPABASE_STUB)
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    try {
      await db.exec(readFileSync(path.join(MIGRATIONS, file), "utf8"))
    } catch (err) {
      throw new Error(`Migration ${file} failed: ${(err as Error).message}`)
    }
  }
  return db
}

export type TestDb = Awaited<ReturnType<typeof createTestDb>>

/**
 * Create an auth user (the profile row comes from the trigger) who has been let in from the waitlist,
 * so they can set up a practice.
 */
export async function createUser(db: TestDb, id: string, name = "Test Coach") {
  const email = `${id.slice(0, 8)}@example.com`
  await db.query(`insert into public.waitlist (email, invited_at) values ($1, now())`, [email])
  await db.query(`insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values ($1, $2, $3, now())`, [
    id,
    email,
    JSON.stringify({ full_name: name }),
  ])
}

/** Run a callback as a signed-in user (role authenticated, auth.uid() = userId), as Supabase would. */
export async function asUser<T>(db: TestDb, userId: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(userId ? `set role authenticated` : `set role anon`)
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [userId ?? ""])
  try {
    return await fn()
  } finally {
    await db.exec(`reset role`)
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`)
  }
}
