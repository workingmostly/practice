import { beforeAll, describe, expect, it } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"

let db: TestDb
let ws: string
let otherWs: string
let client: string
let otherClient: string
let program: string
let token: string

type Shared = {
  client: string
  practice: { name: string; handle: string; accent: string; apps: string[] }
  program: { name: string }
  days: { name: string; program_exercises: { name: string; sets: number }[] }[]
  last: Record<string, unknown[]>
}

const one = async <T,>(userId: string | null, sql: string, params: unknown[] = []) =>
  (await asUser(db, userId, () => db.query<T>(sql, params))).rows[0]
const shared = async (t: string) => (await one<{ p: Shared | null }>(null, `select public.get_shared_program($1) as p`, [t])).p
const logAsClient = (t: string, day = 0) =>
  asUser(db, null, () => db.query<{ id: string }>(
    `select public.log_shared_workout($1, $2::smallint, 'Upper', now() - interval '1 hour', $3::jsonb) as id`,
    [t, day, JSON.stringify([{ name: "Bench Press", sets: [{ kind: "working", reps: "8", weight: "60", time: "", done: true }] }])],
  ))

beforeAll(async () => {
  db = await createTestDb()
  await createUser(db, COACH, "Rob Coach")
  await createUser(db, OTHER, "Other Coach")
  ws = (await one<{ id: string }>(COACH, `select public.create_workspace('Rob Coaching', 'rob') as id`)).id
  otherWs = (await one<{ id: string }>(OTHER, `select public.create_workspace('Other PT', 'other-pt') as id`)).id
  client = (await one<{ id: string }>(COACH, `insert into public.clients (workspace_id, name) values ($1, 'Dan Walsh') returning id`, [ws])).id
  otherClient = (await one<{ id: string }>(OTHER, `insert into public.clients (workspace_id, name) values ($1, 'Tom Fletcher') returning id`, [otherWs])).id
  program = (await one<{ id: string }>(COACH, `insert into public.programs (workspace_id, name) values ($1, 'Upper / lower') returning id`, [ws])).id
  const day = (await one<{ id: string }>(COACH, `insert into public.program_days (workspace_id, program_id, position, name) values ($1, $2, 0, 'Upper') returning id`, [ws, program])).id
  await asUser(db, COACH, () => db.query(
    `insert into public.program_exercises (workspace_id, day_id, position, name, sets, reps) values ($1, $2, 0, 'Bench Press', 4, '6-8')`, [ws, day],
  ))
  token = (await one<{ share_token: string }>(COACH,
    `insert into public.client_programs (workspace_id, client_id, program_id) values ($1, $2, $3) returning share_token`, [ws, client, program],
  )).share_token
})

describe("plan links", () => {
  it("show the client's current program, and only their first name", async () => {
    const p = await shared(token)
    expect(p).toMatchObject({ client: "Dan", practice: { name: "Rob Coaching", handle: "rob" }, program: { name: "Upper / lower" } })
    expect(p?.days).toMatchObject([{ name: "Upper", program_exercises: [{ name: "Bench Press", sets: 4 }] }])
    expect(JSON.stringify(p)).not.toContain(client)
  })

  it("carry the apps the practice offers its clients", async () => {
    await asUser(db, COACH, () => db.query(`update public.workspaces set apps = '{strong}' where id = $1`, [ws]))
    expect((await shared(token))?.practice.apps).toEqual(["strong"])
  })

  it("show nothing for an unknown link, or once the program has ended", async () => {
    expect(await shared("00000000-0000-4000-8000-000000000000")).toBeNull()
    const ended = (await one<{ share_token: string }>(COACH,
      `insert into public.client_programs (workspace_id, client_id, program_id, is_current) values ($1, $2, $3, false) returning share_token`, [ws, client, program],
    )).share_token
    expect(await shared(ended)).toBeNull()
  })

  it("let the client log a workout, which the coach sees and the link remembers", async () => {
    await logAsClient(token)
    const { rows } = await asUser(db, COACH, () => db.query<{ logged_by: string; day_name: string }>(`select logged_by, day_name from public.workout_logs`))
    expect(rows).toEqual([{ logged_by: "client", day_name: "Upper" }])
    expect((await shared(token))?.last["0"]).toMatchObject([{ name: "Bench Press" }])
  })

  it("can't be used to flood the practice", async () => {
    for (let i = 0; i < 9; i++) await logAsClient(token)
    await expect(logAsClient(token)).rejects.toThrow(/too many/)
  })
})

describe("workout logs", () => {
  it("are private to the practice", async () => {
    const { rows } = await asUser(db, OTHER, () => db.query(`select * from public.workout_logs`))
    expect(rows).toEqual([])
    const anon = await asUser(db, null, () => db.query(`select * from public.workout_logs`).catch(() => ({ rows: [] })))
    expect(anon.rows).toEqual([])
  })

  it("can only be logged against the practice's own clients", async () => {
    const log = (c: string) => asUser(db, COACH, () => db.query(
      `insert into public.workout_logs (workspace_id, client_id, day_name, started_at) values ($1, $2, 'Upper', now())`, [ws, c],
    ))
    await expect(log(client)).resolves.toBeTruthy()
    await expect(log(otherClient)).rejects.toThrow()
  })
})

describe("a day's Strong link", () => {
  const LINK = "https://link.strong.app/abc123"
  const save = (url: string | null, name = "Upper") => asUser(db, COACH, () => db.query(`select public.save_program_days($1, $2::jsonb)`, [program, JSON.stringify([
    { name, strong_url: url, strong_for: url ? "abc" : null, exercises: [{ name: "Bench Press", sets: "3", reps: "8" }] },
  ])]))
  const days = async () => (await shared(token))!.days as unknown as { strong_url: string | null; strong_for: string | null }[]

  it("is saved with the day, reaches the client, and is copied with the plan", async () => {
    await save(LINK)
    expect(await days()).toMatchObject([{ strong_url: LINK, strong_for: "abc" }])
    const copy = (await one<{ id: string }>(COACH, `select public.duplicate_program($1, 'Copy') as id`, [program])).id
    expect(await one(COACH, `select strong_url, strong_for from public.program_days where program_id = $1`, [copy])).toEqual({ strong_url: LINK, strong_for: "abc" })
    await save(null)
    expect((await days())[0].strong_url).toBeNull()
  })

  it("has to go to Strong", async () => {
    for (const bad of ["https://example.com/strong", "http://link.strong.app/a", "javascript:alert(1)", "https://verystrong.com/a"]) await expect(save(bad), bad).rejects.toThrow()
  })
})
