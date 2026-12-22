import { beforeAll, describe, expect, it } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"

type Shared = { client: string; practice: { name: string }; folder: { name: string }; items: { title: string }[] }

let db: TestDb
let ws: string, otherWs: string, client: string, otherClient: string, video: string, otherVideo: string, folder: string, token: string

const run = <T,>(userId: string | null, sql: string, params: unknown[] = []) => asUser(db, userId, () => db.query<T>(sql, params))
const id = async (userId: string, sql: string, params: unknown[]) => (await run<{ id: string }>(userId, sql, params)).rows[0].id
const shared = async (t: string) => (await run<{ p: Shared | null }>(null, `select public.get_shared_folder($1) as p`, [t])).rows[0].p
const put = (user: string, w: string, f: string, c: string) =>
  run(user, `insert into public.content_folder_items (workspace_id, folder_id, content_id) values ($1, $2, $3)`, [w, f, c])
const share = (user: string, w: string, f: string, c: string) =>
  run<{ share_token: string }>(user, `insert into public.content_folder_shares (workspace_id, folder_id, client_id) values ($1, $2, $3) returning share_token`, [w, f, c])

beforeAll(async () => {
  db = await createTestDb()
  await createUser(db, COACH, "Rob Coach")
  await createUser(db, OTHER, "Other Coach")
  ws = await id(COACH, `select public.create_workspace('Rob Coaching', 'rob') as id`, [])
  otherWs = await id(OTHER, `select public.create_workspace('Other PT', 'other-pt') as id`, [])
  const addClient = `insert into public.clients (workspace_id, name) values ($1, $2) returning id`
  client = await id(COACH, addClient, [ws, "Dan Walsh"])
  otherClient = await id(OTHER, addClient, [otherWs, "Tom Fletcher"])
  const addVideo = `insert into public.content_items (workspace_id, url, title, tags) values ($1, 'https://example.com/v', $2, '{secret-tag}') returning id`
  video = await id(COACH, addVideo, [ws, "Hip mobility"])
  otherVideo = await id(OTHER, addVideo, [otherWs, "Private to Other"])
  folder = await id(COACH, `insert into public.content_folders (workspace_id, name) values ($1, 'Getting started') returning id`, [ws])
  await put(COACH, ws, folder, video)
  token = (await share(COACH, ws, folder, client)).rows[0].share_token
})

describe("folder links", () => {
  it("show the folder and its content, and nothing private", async () => {
    const p = await shared(token)
    expect(p).toMatchObject({ client: "Dan", practice: { name: "Rob Coaching" }, folder: { name: "Getting started" }, items: [{ title: "Hip mobility" }] })
    for (const secret of ["Walsh", client, "secret-tag"]) expect(JSON.stringify(p)).not.toContain(secret)
  })

  it("show nothing for an unknown link", async () => {
    expect(await shared("00000000-0000-4000-8000-000000000000")).toBeNull()
  })

  it("follow changes to the folder, and stop when it's unshared", async () => {
    const extra = await id(COACH, `insert into public.content_items (workspace_id, url, title) values ($1, 'https://example.com/w', 'Warm-up') returning id`, [ws])
    await put(COACH, ws, folder, extra)
    expect((await shared(token))?.items.map((i) => i.title)).toEqual(["Hip mobility", "Warm-up"])
    await run(COACH, `delete from public.content_items where id = $1`, [extra])
    expect((await shared(token))?.items).toHaveLength(1)
    await run(COACH, `delete from public.content_folder_shares where share_token = $1`, [token])
    expect(await shared(token)).toBeNull()
  })
})

describe("between practices", () => {
  it("hides folders, their content and their links", async () => {
    await share(COACH, ws, folder, client)
    for (const user of [OTHER, null]) {
      for (const t of ["content_folders", "content_folder_items", "content_folder_shares"]) {
        expect((await run(user, `select * from public.${t} where workspace_id = $1`, [ws])).rows, t).toEqual([])
      }
    }
  })

  it("stops a coach putting another's content in a folder, or using another's folder or client", async () => {
    const mine = await id(OTHER, `insert into public.content_folders (workspace_id, name) values ($1, 'Mine') returning id`, [otherWs])
    await expect(put(OTHER, otherWs, mine, video)).rejects.toThrow(/row-level security/)
    await expect(put(OTHER, otherWs, folder, otherVideo)).rejects.toThrow(/row-level security/)
    await expect(put(OTHER, ws, folder, video)).rejects.toThrow(/row-level security/)
    await expect(share(OTHER, otherWs, folder, otherClient)).rejects.toThrow(/row-level security/)
    await expect(share(OTHER, otherWs, mine, client)).rejects.toThrow(/row-level security/)
  })
})
