import { beforeAll, describe, expect, it } from "vitest"
import { nutritionAppsFor, trainingAppsFor } from "@/lib/clients"
import { toPlanDays, toSavePayload } from "@/lib/exercises/convert"
import { ALL_NAV, showsItem } from "@/lib/nav"
import { ALL_OFFERS, meets, toOffers } from "@/lib/offers"
import { MIXES, PLAN_TEMPLATES, mixOf } from "@/lib/plan-templates"
import { starterDays } from "@/lib/starter-programs"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const SESSION = { sport: "run", note: "", blocks: [{ times: 1, steps: [{ amount: "5", unit: "km", effort: "easy", target: "" }] }] }

const LIFT = { name: "Back squat", sets: "3", reps: "5", load: "", rest: "", rest_seconds: null, superset: null, notes: "", exercise_id: null, measure: "weight_reps", set_list: [] }

let db: TestDb, ws: string, client: string, plan: string, token: string
const one = async <T,>(userId: string | null, sql: string, params: unknown[] = []) => (await asUser(db, userId, () => db.query<T>(sql, params))).rows[0]
const id = async (sql: string, params: unknown[]) => (await one<{ id: string }>(COACH, sql, params)).id
const give = async (program: string) => (await one<{ share_token: string }>(COACH, `insert into public.client_programs (workspace_id, client_id, program_id) values ($1, $2, $3) returning share_token`, [ws, client, program])).share_token
type Shared = { days: { name: string; session: unknown; program_exercises: { name: string }[] }[]; last: Record<string, { session?: unknown }[]> }
const shared = async (t: string) => (await one<{ p: Shared }>(null, `select public.get_shared_program($1) as p`, [t])).p

beforeAll(async () => {
  db = await createTestDb()
  await createUser(db, COACH, "Rob Coach")
  ws = await id(`select public.create_workspace('Rob Coaching', 'rob') as id`, [])
  client = await id(`insert into public.clients (workspace_id, name) values ($1, 'Dan Walsh') returning id`, [ws])
  plan = await id(`insert into public.programs (workspace_id, name) values ($1, 'Run and lift') returning id`, [ws])
  await one(COACH, `select public.save_program_days($1, $2::jsonb)`, [plan, JSON.stringify([{ name: "Lower", exercises: [LIFT], session: null }, { name: "Easy run", exercises: [], session: SESSION }])])
  token = await give(plan)
})

describe("plans with workouts and runs", () => {
  it("reach the client as one plan on one link", async () => {
    expect((await shared(token)).days).toMatchObject([{ name: "Lower", session: null, program_exercises: [{ name: "Back squat" }] }, { name: "Easy run", session: SESSION, program_exercises: [] }])
    await expect(give(plan)).rejects.toThrow(/client_programs_one_current/)
  })

  it("log a run from the link, and show it next time", async () => {
    const session = { sport: "run", minutes: 28, distance: 5, unit: "km", effort: 4, note: "" }
    await one(null, `select public.log_shared_workout($1, 1::smallint, 'Easy run', now(), $2::jsonb)`, [token, JSON.stringify([{ exercise_id: null, name: "Run", measure: "distance_duration", sets: [], session }])])
    const { last } = await shared(token)
    expect(last["1"][0].session).toEqual(session)
    expect(last["0"]).toBeUndefined()
  })

  it("keep both kinds of day when copied", async () => {
    const copy = await id(`select public.duplicate_program($1, 'Copy') as id`, [plan])
    const rows = await asUser(db, COACH, () => db.query<{ session: unknown; n: number }>(`select d.session, (select count(*)::int from public.program_exercises e where e.day_id = d.id) as n from public.program_days d where d.program_id = $1 order by position`, [copy]))
    expect(rows.rows).toEqual([{ session: null, n: 1 }, { session: SESSION, n: 0 }])
  })

  it("survive being opened and saved in the builder", () => {
    const saved = [{ position: 0, name: "Lower", program_exercises: [] }, { position: 1, name: "Easy run", session: SESSION, program_exercises: [] }]
    const { days } = toPlanDays(saved, [])
    expect(toSavePayload(days, new Map()).map((d) => d.session)).toEqual([null, SESSION])
  })
})

describe("training templates", () => {
  it("sort into strength, conditioning and both, with something in every day", () => {
    for (const m of MIXES) expect(PLAN_TEMPLATES.some((t) => mixOf(t.days) === m.value)).toBe(true)
    for (const t of PLAN_TEMPLATES) for (const d of starterDays(t.key)) expect(d.session ? d.session.blocks.length : d.exercises.length, `${t.name}: ${d.name}`).toBeGreaterThan(0)
  })
})

describe("what a practice coaches", () => {
  it("shows everything until they choose, and only what they ticked after", () => {
    expect(toOffers(null)).toEqual(ALL_OFFERS)
    expect(toOffers([])).toEqual(ALL_OFFERS)
    expect(toOffers(["supplements", "nonsense", "strength"])).toEqual(["strength", "supplements"])
    const lifter = toOffers(["strength"])
    expect(ALL_NAV.filter((n) => showsItem(n, lifter)).map((n) => n.key)).not.toContain("nutrition")
    expect(meets(lifter, "conditioning")).toBe(false)
    expect(trainingAppsFor(lifter).map((a) => a.value)).not.toContain("garmin")
    expect(nutritionAppsFor(toOffers(["supplements"]))).toEqual([])
  })
})
