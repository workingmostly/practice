import { beforeAll, describe, expect, it } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

let db: TestDb

// The migration's own cleanup, run on sample text: "Online" leaves Location for its own switch.
const TIDY = `nullif(btrim(regexp_replace(coalesce($1::text, ''), '(\\s*(,|&|\\+|/|\\yand\\y|\\yor\\y))?\\s*\\yonline\\y(\\s+only\\y)?', '', 'gi'), ' ,&+/'), '')`

beforeAll(async () => {
  db = await createTestDb()
  await createUser(db, "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "Olly Coach")
  await asUser(db, "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", () => db.query(`select public.create_workspace('Olly Online', 'olly')`))
  await db.query(`update public.workspaces set profile_published = true`)
})

describe("coaching online", () => {
  it("is off to start with and shows on the public profile when on", async () => {
    const online = async () => (await asUser(db, null, () => db.query<{ v: boolean }>(`select (public.get_public_profile('olly') ->> 'online')::boolean as v`))).rows[0].v
    expect(await online()).toBe(false)
    await db.query(`update public.workspaces set offers_online = true`)
    expect(await online()).toBe(true)
  })

  it("takes the word out of an old Location", async () => {
    const cases: [string, string | null][] = [
      ["Bristol and online", "Bristol"], ["Bristol & Online", "Bristol"], ["Manchester, online", "Manchester"],
      ["Online", null], ["Online only", null], ["Online, Leeds", "Leeds"], ["London / online", "London"], ["Bath", "Bath"],
    ]
    for (const [before, after] of cases) expect((await db.query<{ v: string | null }>(`select ${TIDY} as v`, [before])).rows[0].v, before).toBe(after)
  })
})
