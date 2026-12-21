import { beforeAll, describe, expect, it } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const ADMIN = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"

let db: TestDb
let ws: string
let otherWs: string

const send = (user: string, workspace: string | null, message = "The player is great") =>
  asUser(db, user, () => db.query(`insert into public.feedback (workspace_id, kind, message, page) values ($1, 'feedback', $2, '/training')`, [workspace, message]))
const read = async (user: string) => (await asUser(db, user, () => db.query<{ message: string }>(`select message from public.feedback order by created_at`))).rows.map((r) => r.message)

beforeAll(async () => {
  db = await createTestDb()
  await createUser(db, COACH, "Rob Coach")
  await createUser(db, OTHER, "Other Coach")
  await createUser(db, ADMIN, "Practice Admin")
  await db.query(`insert into public.platform_admins (user_id) values ($1)`, [ADMIN])
  ws = await asUser(db, COACH, async () => (await db.query<{ id: string }>(`select public.create_workspace('Rob Coaching', 'rob') as id`)).rows[0].id)
  otherWs = await asUser(db, OTHER, async () => (await db.query<{ id: string }>(`select public.create_workspace('Other PT', 'other-pt') as id`)).rows[0].id)
})

describe("feedback", () => {
  it("can be sent by a coach, who sees only their own", async () => {
    await send(COACH, ws)
    await send(OTHER, otherWs, "Can I export programs?")
    expect(await read(COACH)).toEqual(["The player is great"])
    expect(await read(OTHER)).toEqual(["Can I export programs?"])
  })

  it("is read in full by Practice's admins", async () => {
    expect(await read(ADMIN)).toEqual(["The player is great", "Can I export programs?"])
  })

  it("can't be sent in another practice's name, or empty", async () => {
    await expect(send(COACH, otherWs)).rejects.toThrow()
    await expect(send(COACH, ws, "")).rejects.toThrow()
  })

  it("can't be read by someone signed out", async () => {
    const { rows } = await asUser(db, null, () => db.query(`select * from public.feedback`).catch(() => ({ rows: [] })))
    expect(rows).toEqual([])
  })
})
