import { beforeEach, describe, expect, it } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
let db: TestDb, ws: string
const run = <T,>(sql: string, params: unknown[] = [], who: string | null = COACH) => asUser(db, who, () => db.query<T>(sql, params))
const add = async (name: string, status = "active") =>
  (await run<{ id: string }>(`insert into public.clients (workspace_id, name, status) values ($1, $2, $3) returning id`, [ws, name, status])).rows[0].id
const plan = (status: string) => db.query(`insert into public.practice_plans (workspace_id, stripe_customer_id, status) values ($1, 'cus_1', $2)
  on conflict (workspace_id) do update set status = $2`, [ws, status])
const LIMIT = /free plan covers 2/

beforeEach(async () => {
  db = await createTestDb()
  await createUser(db, COACH, "Rob Coach")
  await createUser(db, OTHER, "Other Coach")
  ws = (await run<{ id: string }>(`select public.create_workspace('Rob Coaching', 'rob') as id`)).rows[0].id
})

describe("the free plan's limit", () => {
  it("covers two active clients, and any number of leads, paused and archived ones", async () => {
    await add("One"); await add("Two")
    for (const s of ["lead", "paused", "archived"]) await add(`A ${s}`, s)
    await expect(add("Three")).rejects.toThrow(LIMIT)
  })

  it("can't be got round by editing, by restoring, or by adding several at once", async () => {
    await add("One")
    await expect(run(`insert into public.clients (workspace_id, name) values ($1, 'Two'), ($1, 'Three')`, [ws])).rejects.toThrow(LIMIT)
    await add("Two")
    const lead = await add("Lead", "lead")
    await expect(run(`update public.clients set status = 'active' where id = $1`, [lead])).rejects.toThrow(LIMIT)
  })

  it("frees a place when a client is paused", async () => {
    const one = await add("One"); await add("Two")
    await run(`update public.clients set status = 'paused' where id = $1`, [one])
    await add("Three")
  })

  it("lifts with a paid plan, including while a payment is retried, and comes back when it ends", async () => {
    await add("One"); await add("Two")
    await plan("active"); const three = await add("Three")
    await plan("past_due"); await add("Four")
    await plan("canceled")
    await expect(add("Five")).rejects.toThrow(LIMIT)
    // Clients they already have stay active, and can still be edited.
    await run(`update public.clients set name = 'Three B', status = 'active' where id = $1`, [three])
    expect((await run<{ n: number }>(`select count(*)::int as n from public.clients where status = 'active'`)).rows[0].n).toBe(4)
  })
})

describe("practice_plans", () => {
  it("can be read by the practice and written by nobody signed in", async () => {
    await plan("canceled")
    expect((await run(`select * from public.practice_plans`)).rows).toHaveLength(1)
    expect((await run(`select * from public.practice_plans`, [], OTHER)).rows).toHaveLength(0)
    await expect(run(`update public.practice_plans set status = 'active'`)).rejects.toThrow(/permission denied/)
    await expect(run(`insert into public.practice_plans (workspace_id, status) values ($1, 'active')`, [ws])).rejects.toThrow(/permission denied/)
  })
})

describe("hiding \"Powered by Practice\"", () => {
  const shown = async () => (await run<{ p: { theme: { powered_by: boolean } } }>(`select public.get_public_profile('rob') as p`, [], null)).rows[0].p.theme.powered_by
  it("works on Pro only, and it's back when Pro ends", async () => {
    await run(`update public.workspaces set profile_published = true where id = $1`, [ws])
    expect(await shown()).toBe(true)
    await run(`update public.workspaces set profile_powered_by = false where id = $1`, [ws])
    expect(await shown()).toBe(true)
    await plan("active")
    expect(await shown()).toBe(false)
    await plan("canceled")
    expect(await shown()).toBe(true)
  })
})

describe("extra free seats", () => {
  const give = (n: number, who = OTHER) => run(`select public.admin_set_extra_seats($1, $2)`, [ws, n], who)
  beforeEach(() => db.query(`insert into public.platform_admins (user_id) values ($1)`, [OTHER]))

  it("come from an admin, and raise the free limit for that practice", async () => {
    await give(2)
    for (const n of ["One", "Two", "Three", "Four"]) await add(n)
    await expect(add("Five")).rejects.toThrow(/free plan covers 4/)
    // Taking them back leaves the clients they have.
    await give(0)
    expect((await run<{ n: number }>(`select count(*)::int as n from public.clients where status = 'active'`)).rows[0].n).toBe(4)
    await expect(add("Six")).rejects.toThrow(LIMIT)
    const row = (await run<{ workspace_id: string; active_clients: number; extra_seats: number; paid_seats: number | null }>(`select * from public.admin_accounts() where user_id = $1`, [COACH], OTHER)).rows[0]
    expect(row).toMatchObject({ workspace_id: ws, extra_seats: 0, paid_seats: null })
    expect(Number(row.active_clients)).toBe(4)
  })

  it("can't be given by a coach, to themselves or through their practice's settings", async () => {
    await expect(give(5, COACH)).rejects.toThrow()
    await run(`update public.workspaces set bonus_free_clients = 50 where id = $1`, [ws])
    expect((await db.query<{ n: number }>(`select bonus_free_clients as n from public.workspaces where id = $1`, [ws])).rows[0].n).toBe(0)
    await expect(give(-1)).rejects.toThrow()
    await expect(give(501)).rejects.toThrow()
  })
})

describe("founders and unlimited accounts", () => {
  const perks = (founder: boolean | null, unlimited: boolean | null, who = OTHER) => run(`select public.admin_set_perks($1, $2, $3)`, [ws, founder, unlimited], who)
  const flags = async () => (await db.query(`select founder, unlimited from public.workspaces where id = $1`, [ws])).rows[0]
  beforeEach(() => db.query(`insert into public.platform_admins (user_id) values ($1)`, [OTHER]))

  it("unlimited lifts the client limit, and it's back when that's taken away", async () => {
    await perks(null, true)
    for (const n of ["One", "Two", "Three", "Four"]) await add(n)
    await perks(null, false)
    await expect(add("Five")).rejects.toThrow(LIMIT)
  })

  it("unlimited has everything in Pro: no label, and their own domain", async () => {
    await run(`update public.workspaces set profile_published = true, profile_powered_by = false where id = $1`, [ws])
    await db.query(`insert into public.practice_domains (workspace_id, domain, live_at) values ($1, 'rob.example', now())`, [ws])
    const seen = async () => (await run<{ label: boolean; on: boolean; domain: string | null }>(`select (public.get_public_profile('rob')->'theme'->>'powered_by')::boolean as label,
      (public.domain_profile('rob.example')->>'on')::boolean as on, public.profile_domain('rob') as domain`, [], null)).rows[0]
    expect(await seen()).toEqual({ label: true, on: false, domain: null })
    await perks(null, true)
    expect(await seen()).toEqual({ label: false, on: true, domain: "rob.example" })
  })

  it("are given separately, and a founder alone gets only the badge", async () => {
    await perks(true, null)
    expect(await flags()).toEqual({ founder: true, unlimited: false })
    await add("One"); await add("Two")
    await expect(add("Three")).rejects.toThrow(LIMIT)
    await perks(null, true)
    expect(await flags()).toEqual({ founder: true, unlimited: true })
    expect((await run(`select founder, unlimited from public.admin_accounts() where user_id = $1`, [COACH], OTHER)).rows[0]).toEqual({ founder: true, unlimited: true })
  })

  it("can't be given by a coach, to themselves or through their practice's settings", async () => {
    await expect(perks(true, true, COACH)).rejects.toThrow()
    await run(`update public.workspaces set unlimited = true, founder = true where id = $1`, [ws])
    expect(await flags()).toEqual({ founder: false, unlimited: false })
    await expect(run(`select public.practice_has_pro($1)`, [ws])).rejects.toThrow(/permission denied/)
  })
})
