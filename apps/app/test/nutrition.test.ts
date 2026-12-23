import { beforeAll, describe, expect, it } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"

let db: TestDb
let ws: string
let client: string
let otherClient: string
let token: string
let otherToken: string

type Shared = { client: string; plan: { name: string; calories: number }; entries: { id: string; name: string }[]; recent: { name: string; calories: number }[] }

const one = async <T,>(userId: string | null, sql: string, params: unknown[] = []) =>
  (await asUser(db, userId, () => db.query<T>(sql, params))).rows[0]
const shared = async (t: string) => (await one<{ p: Shared | null }>(null, `select public.get_shared_nutrition($1, current_date) as p`, [t])).p
const log = async (t: string, name = "Porridge", calories = 350, daysAgo = 0, meal = "breakfast") =>
  (await one<{ id: string }>(null, `select public.log_shared_food($1, current_date - $2::int, $3, $4, $5, 12.5, 55, 8) as id`, [t, daysAgo, meal, name, calories])).id
const remove = async (t: string, id: string) => (await one<{ ok: boolean }>(null, `select public.remove_shared_food($1, $2) as ok`, [t, id])).ok

async function setUp(coach: string, name: string, handle: string, clientName: string) {
  await createUser(db, coach, name)
  const w = (await one<{ id: string }>(coach, `select public.create_workspace($1, $2) as id`, [name, handle])).id
  const c = await one<{ id: string; nutrition_token: string }>(coach, `insert into public.clients (workspace_id, name) values ($1, $2) returning id, nutrition_token`, [w, clientName])
  return { w, c }
}
const assign = async (name: string, calories: number) => {
  const plan = (await one<{ id: string }>(COACH, `insert into public.nutrition_plans (workspace_id, name, calories) values ($1, $2, $3) returning id`, [ws, name, calories])).id
  await asUser(db, COACH, () => db.query(`update public.client_nutrition set is_current = false where client_id = $1`, [client]))
  await asUser(db, COACH, () => db.query(`insert into public.client_nutrition (workspace_id, client_id, nutrition_plan_id) values ($1, $2, $3)`, [ws, client, plan]))
}

beforeAll(async () => {
  db = await createTestDb()
  const a = await setUp(COACH, "Rob Coaching", "rob", "Dan Walsh")
  const b = await setUp(OTHER, "Other PT", "other-pt", "Tom Fletcher")
  ws = a.w; client = a.c.id; token = a.c.nutrition_token
  otherClient = b.c.id; otherToken = b.c.nutrition_token
  await assign("Cut", 2000)
})

describe("nutrition links", () => {
  it("show the plan, and only the client's first name", async () => {
    const p = await shared(token)
    expect(p).toMatchObject({ client: "Dan", plan: { name: "Cut", calories: 2000 }, entries: [], recent: [] })
    expect(JSON.stringify(p)).not.toContain("Walsh")
    expect(JSON.stringify(p)).not.toContain(client)
  })

  it("show nothing for an unknown link or a client without a plan", async () => {
    expect(await shared("00000000-0000-4000-8000-000000000000")).toBeNull()
    expect(await shared(otherToken)).toBeNull()
    await expect(log(otherToken)).rejects.toThrow(/not found/)
  })

  it("let the client log food, which the coach sees, and take it off again", async () => {
    const id = await log(token)
    await log(token, "porridge", 400, 1)
    const p = await shared(token)
    expect(p?.entries).toMatchObject([{ id, name: "Porridge" }])
    expect(p?.recent).toHaveLength(1)
    const { rows } = await asUser(db, COACH, () => db.query(`select 1 from public.nutrition_logs`))
    expect(rows).toHaveLength(2)
    expect(await remove(otherToken, id)).toBe(false)
    expect(await remove(token, id)).toBe(true)
    expect((await shared(token))?.entries).toEqual([])
  })

  it("keep working, with the same food, when the plan changes", async () => {
    await log(token, "Eggs", 200)
    await assign("Maintenance", 2500)
    expect(await shared(token)).toMatchObject({ plan: { name: "Maintenance" }, entries: [{ name: "Eggs" }] })
  })

  it("only take food for the last week, and real meals", async () => {
    await expect(log(token, "Eggs", 200, 8)).rejects.toThrow(/out of range/)
    await expect(log(token, "Eggs", 200, -2)).rejects.toThrow(/out of range/)
    await expect(log(token, "Eggs", 200, 0, "brunch")).rejects.toThrow()
    await expect(log(token, "Eggs", -5)).rejects.toThrow()
    await expect(log(token, "  ")).rejects.toThrow()
  })

  it("stop when the client is archived", async () => {
    const id = (await shared(token))!.entries[0].id
    await asUser(db, COACH, () => db.query(`update public.clients set status = 'archived' where id = $1`, [client]))
    expect(await shared(token)).toBeNull()
    await expect(log(token)).rejects.toThrow(/not found/)
    expect(await remove(token, id)).toBe(false)
    await asUser(db, COACH, () => db.query(`update public.clients set status = 'active' where id = $1`, [client]))
  })

  it("can't be used to flood the practice", async () => {
    await expect((async () => { for (let i = 0; i < 101; i++) await log(token, `Food ${i}`) })()).rejects.toThrow(/too many/)
  })
})

describe("food logs", () => {
  it("are private to the practice", async () => {
    expect((await asUser(db, OTHER, () => db.query(`select * from public.nutrition_logs`))).rows).toEqual([])
    const anon = await asUser(db, null, () => db.query(`select * from public.nutrition_logs`).catch(() => ({ rows: [] })))
    expect(anon.rows).toEqual([])
  })
  it("can only be against the practice's own clients", async () => {
    await expect(asUser(db, COACH, () => db.query(
      `insert into public.nutrition_logs (workspace_id, client_id, day, meal, name, calories) values ($1, $2, current_date, 'lunch', 'Soup', 200)`, [ws, otherClient],
    ))).rejects.toThrow()
  })
})
