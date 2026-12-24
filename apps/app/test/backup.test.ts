import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { collect, lock, restoreSql, unlock } from "../../../scripts/backup.mjs"
import { createTestDb, createUser, type TestDb } from "./db"

const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const MORE_AUTH = `alter table auth.users add instance_id uuid, add aud text, add role text, add raw_app_meta_data jsonb, add updated_at timestamptz,
  add confirmation_token text, add recovery_token text, add email_change_token_new text, add email_change text;
  create table auth.identities (id uuid primary key, user_id uuid, provider_id text, provider text, identity_data jsonb, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz)`
const USER = {
  id: COACH, aud: "authenticated", role: "authenticated", email: "rob@example.com", email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: { provider: "google" },
  user_metadata: { full_name: "Rob O'Coach $$" }, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
  identities: [{ identity_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", id: "12345", user_id: COACH, provider: "google", identity_data: { sub: "12345" }, created_at: "2026-01-01T00:00:00Z" }],
}
const PHOTO = Buffer.from([0, 255, 1, 2, 200])

let live: TestDb, fresh: TestDb, server: Server, url: string
const tableNames = async (db: TestDb) => (await db.query<{ t: string }>("select tablename t from pg_tables where schemaname = 'public' order by 1")).rows.map((r) => r.t)
const contents = async (db: TestDb, t: string) => (await db.query<{ j: string }>(`select coalesce(json_agg(x order by x::text), '[]')::text j from public."${t}" x`)).rows[0].j

beforeAll(async () => {
  ;[live, fresh] = await Promise.all([createTestDb(), createTestDb()])
  await fresh.exec(MORE_AUTH)
  await createUser(live, COACH, "Rob Coach")
  await live.exec(`
    set session_replication_role = replica;
    insert into workspaces (id, name, handle) values ('11111111-1111-4111-8111-111111111111', 'Rob''s "Gym" 💪', 'rob');
    insert into workspace_members (workspace_id, user_id, role) values ('11111111-1111-4111-8111-111111111111', '${COACH}', 'owner');
    insert into clients (workspace_id, name, notes) select '11111111-1111-4111-8111-111111111111', 'Client ' || n, E'Line one\\nLine two \\\\ $b$ ''quoted''' from generate_series(1, 2050) n;
    insert into waivers (workspace_id, agreement, questions) values ('11111111-1111-4111-8111-111111111111', 'Train safely.', '[{"id":"a","text":"Any heart condition?"}]');
    set session_replication_role = origin;`)

  // Answers like Supabase: at most 1,000 rows at a time.
  server = createServer(async (req, res) => {
    const u = new URL(req.url!, "http://x"), send = (body: unknown, headers = {}) => { res.writeHead(200, headers); res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body)) }
    if (req.headers.apikey !== "sb_secret_test") { res.writeHead(401); return res.end() }
    if (u.pathname === "/rest/v1/") {
      const cols = await live.query<{ t: string; c: string; pk: boolean }>(`select c.table_name t, c.column_name c, exists(select 1 from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey) where i.indisprimary and i.indrelid = format('public.%I', c.table_name)::regclass and a.attname = c.column_name) pk from information_schema.columns c where table_schema = 'public' order by ordinal_position`)
      const definitions: Record<string, { properties: Record<string, { description?: string }> }> = {}
      for (const { t, c, pk } of cols.rows) (definitions[t] ??= { properties: {} }).properties[c] = pk ? { description: "Note:\nThis is a Primary Key.<pk/>" } : {}
      return send({ definitions })
    }
    if (u.pathname.startsWith("/rest/v1/")) {
      const t = u.pathname.split("/")[3], offset = Number(u.searchParams.get("offset")), order = u.searchParams.get("order")!.split(",").map((c) => `"${c}"`).join(",")
      const { rows: [r] } = await live.query<{ j: string; n: number }>(`select coalesce(json_agg(x), '[]')::text j, (select count(*) from public."${t}")::int n from (select * from public."${t}" order by ${order} limit 1000 offset ${offset}) x`)
      return send(r.j, { "content-range": `${offset}-/${r.n}` })
    }
    if (u.pathname === "/auth/v1/admin/users") return send({ users: [{ id: COACH }] })
    if (u.pathname.startsWith("/auth/v1/admin/users/")) return send(USER)
    if (u.pathname === "/storage/v1/bucket") return send([{ id: "public-images" }])
    if (u.pathname.startsWith("/storage/v1/object/list/")) {
      let body = ""; for await (const c of req) body += c
      return send(JSON.parse(body).prefix ? [{ id: "1", name: "a photo.png", metadata: { mimetype: "image/png" } }] : [{ id: null, name: "rob" }])
    }
    if (u.pathname === "/storage/v1/object/public-images/rob/a%20photo.png") return send(PHOTO)
    res.writeHead(404); res.end()
  }).listen(0)
  await new Promise((r) => server.once("listening", r))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(() => { server.close() })

describe("backups", () => {
  it("come back exactly as they were, in an empty database", async () => {
    const backup = unlock(lock(await collect(url, "sb_secret_test"), "a-password"), "a-password")
    expect(Object.keys(backup.tables).sort()).toEqual(await tableNames(live))
    expect(backup.tables.clients.count).toBe(2050)
    expect(backup.files).toEqual([{ bucket: "public-images", path: "rob/a photo.png", type: "image/png", data: PHOTO.toString("base64") }])
    await fresh.exec(restoreSql(backup))
    for (const t of await tableNames(live)) expect(await contents(fresh, t), t).toBe(await contents(live, t))
    const { rows } = await fresh.query("select u.email, u.raw_user_meta_data->>'full_name' name, i.provider_id from auth.users u join auth.identities i on i.user_id = u.id")
    expect(rows).toEqual([{ email: "rob@example.com", name: "Rob O'Coach $$", provider_id: "12345" }])
  })
  it("can't be read without the password, or once changed", () => {
    const file = lock({ secret: "health answers" }, "right")
    expect(file.toString("latin1")).not.toContain("health")
    expect(() => unlock(file, "wrong")).toThrow(/password is wrong/)
    file[file.length - 1] ^= 1
    expect(() => unlock(file, "right")).toThrow(/damaged/)
  })
  it("fail loudly if the key stops working", async () => {
    await expect(collect(url, "sb_secret_old")).rejects.toThrow(/didn't accept the key/)
  })
})
