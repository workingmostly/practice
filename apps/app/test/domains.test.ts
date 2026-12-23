import { beforeEach, expect, it } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
let db: TestDb, ws: string
const as = <T,>(who: string | null, sql: string, params: unknown[] = []) => asUser(db, who, () => db.query<T>(sql, params))
const plan = (status: string) => db.query(`insert into public.practice_plans (workspace_id, status) values ($1, $2) on conflict (workspace_id) do update set status = $2`, [ws, status])
const visit = async (domain = "jess.com") => (await as<{ p: unknown }>(null, `select public.domain_profile($1) p`, [domain])).rows[0].p
const canonical = async () => (await as<{ d: unknown }>(null, `select public.profile_domain('jess') d`)).rows[0].d

beforeEach(async () => {
  db = await createTestDb()
  await createUser(db, COACH, "Jess")
  await createUser(db, OTHER, "Other")
  ws = (await as<{ id: string }>(COACH, `select public.create_workspace('Jess', 'jess') as id`)).rows[0].id
  await db.query(`update public.workspaces set profile_published = true`)
  await db.query(`insert into public.practice_domains (workspace_id, domain) values ($1, 'jess.com')`, [ws])
})

it("shows a profile only once its DNS is right and while Pro is running", async () => {
  await plan("active")
  expect(await visit()).toBeNull()
  await db.query(`update public.practice_domains set live_at = now()`)
  expect(await visit("JESS.com")).toEqual({ handle: "jess", on: true })
  expect(await canonical()).toBe("jess.com")
  await plan("canceled")
  expect(await visit()).toEqual({ handle: "jess", on: false })
  expect(await canonical()).toBeNull()
  expect(await visit("other.com")).toBeNull()
})

it("can be seen only by the practice, and changed only by the server", async () => {
  expect((await as(COACH, `select * from public.practice_domains`)).rows).toHaveLength(1)
  for (const who of [OTHER, null]) expect((await as(who, `select * from public.practice_domains`)).rows).toHaveLength(0)
  await expect(as(COACH, `update public.practice_domains set live_at = now()`)).rejects.toThrow(/permission denied/)
  await expect(as(COACH, `insert into public.practice_domains (workspace_id, domain) values ($1, 'x.com')`, [ws])).rejects.toThrow(/permission denied/)
})

it("belongs to one practice at a time", async () => {
  const other = (await as<{ id: string }>(OTHER, `select public.create_workspace('Other', 'other') as id`)).rows[0].id
  await expect(db.query(`insert into public.practice_domains (workspace_id, domain) values ($1, 'jess.com')`, [other])).rejects.toThrow(/unique/)
  await expect(db.query(`insert into public.practice_domains (workspace_id, domain) values ($1, 'www.x.com')`, [other])).rejects.toThrow(/check/)
})
