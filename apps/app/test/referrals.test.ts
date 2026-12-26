import { beforeEach, describe, expect, it, vi } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

vi.mock("server-only", () => ({}))
type Call = { method: string; path: string; params: Record<string, unknown>; key?: string }
const fake = vi.hoisted(() => ({ calls: [] as Call[], bills: [] as { amount_paid: number }[], credits: [] as { ending_balance: number; metadata: Record<string, string> }[] }))
vi.mock("@/lib/stripe", () => ({
  stripe: async (method: string, path: string, params: Record<string, unknown>, _account?: string, key?: string) => {
    fake.calls.push({ method, path, params, key })
    if (path === "invoices") return { data: fake.bills }
    if (method === "GET") return { data: fake.credits }
    const made = { ending_balance: (fake.credits[0]?.ending_balance ?? 0) + (params.amount as number), metadata: params.metadata as Record<string, string> }
    fake.credits.unshift(made)
    return made
  },
}))

import { nextBill } from "@/lib/plan"
import { settleReferrals } from "@/lib/referral-rewards"
import { REFERRALS_NEEDED, REWARD_PENCE, referralCode, referralLink, referralProgress } from "@/lib/referrals"

const id = (n: number) => `${String(n).repeat(8)}-aaaa-4aaa-8aaa-aaaaaaaaaaaa`
const JESS = id(1)
let db: TestDb, jess: string
const run = <T,>(sql: string, params: unknown[] = [], who: string | null = JESS) => asUser(db, who, () => db.query<T>(sql, params))
const practice = async (who: string, handle: string) => (await run<{ id: string }>(`select public.create_workspace($1, $1) as id`, [handle], who)).rows[0].id
const claim = (who: string | null, code: string) => run(`select public.claim_referral($1)`, [code], who)
const counts = async (who = JESS) => (await run<{ joined: number; paid: number }>(`select * from public.referral_counts($1)`, [jess], who)).rows[0]
const pay = async (ws: string) => (await db.query<{ workspace_id: string; number: number }>(`select * from public.referral_paid($1, 3, 1000)`, [ws])).rows
/** Someone who joins with a link, and sets up their practice. */
const join = async (n: number, code = "jess") => {
  await createUser(db, id(n), `Coach ${n}`)
  await claim(id(n), code)
  return practice(id(n), `coach-${n}`)
}

beforeEach(async () => {
  Object.assign(fake, { calls: [], bills: [], credits: [] })
  db = await createTestDb()
  await createUser(db, JESS, "Jess")
  jess = await practice(JESS, "jess")
})

describe("whose link they followed", () => {
  it("counts a new coach once, for the first link they used", async () => {
    await practice((await createUser(db, id(2)), id(2)), "sam")
    await createUser(db, id(3))
    await claim(id(3), " JESS "); await claim(id(3), "sam"); await claim(id(3), "jess")
    expect(await counts()).toEqual({ joined: 1, paid: 0 })
  })

  it("doesn't count themselves, anyone with a practice, old accounts, or an address nobody has", async () => {
    await claim(JESS, "jess")
    await createUser(db, id(2)); await practice(id(2), "sam"); await claim(id(2), "jess")
    await createUser(db, id(3)); await db.query(`update auth.users set created_at = now() - interval '3 days' where id = $1`, [id(3)]); await claim(id(3), "jess")
    await createUser(db, id(4)); await claim(id(4), "nobody")
    expect(await counts()).toEqual({ joined: 0, paid: 0 })
    await expect(claim(null, "jess")).rejects.toThrow(/permission denied/)
  })

  it("still finds them after they change their address, until someone else has it", async () => {
    await run(`update public.workspaces set handle = 'jesscarter' where id = $1`, [jess])
    await join(2)
    expect((await counts()).joined).toBe(1)
    await createUser(db, id(3)); await practice(id(3), "jess")
    await join(4)
    expect((await counts()).joined).toBe(1)
    await join(5, "jesscarter")
    expect((await counts()).joined).toBe(2)
  })

  it("is kept private: nobody can read who, count for another practice, or write any of it", async () => {
    await join(2)
    expect(await counts(id(2))).toEqual({ joined: 0, paid: 0 })
    for (const sql of [`select * from public.referrals`, `select * from public.past_handles`, `update public.referrals set paid_at = now()`,
      `insert into public.referral_rewards (workspace_id, number, pence) values ('${jess}', 1, 1000)`, `select * from public.referral_paid('${jess}', 1, 1000)`]) {
      await expect(run(sql)).rejects.toThrow(/permission denied/)
    }
  })
})

describe("rewards", () => {
  it("come with every third coach who pays, once each", async () => {
    const all: string[] = []
    for (const n of [2, 3, 4, 5, 6, 7]) all.push(await join(n))
    expect(await pay(all[0])).toEqual([]); expect(await pay(all[1])).toEqual([])
    expect(await pay(all[1])).toEqual([]) // their next bill
    expect(await pay(all[2])).toEqual([{ workspace_id: jess, number: 1 }])
    expect(await pay(all[2])).toEqual([]); expect(await pay(all[3])).toEqual([]); expect(await pay(all[4])).toEqual([])
    expect(await pay(all[5])).toEqual([{ workspace_id: jess, number: 2 }])
    expect(await counts()).toEqual({ joined: 6, paid: 6 })
    expect(await pay(jess)).toEqual([]) // nobody referred Jess
  })

  it("still count a coach who has since deleted their account, but not one who never paid", async () => {
    const [two] = [await join(2), await join(3)]
    await pay(two)
    await db.query(`delete from auth.users where id in ($1, $2)`, [id(2), id(3)])
    expect(await counts()).toEqual({ joined: 1, paid: 1 })
  })
})

/** Enough of Supabase's client for settleReferrals, on the test database. */
function admin() {
  const from = (table: string) => {
    let set: Record<string, unknown> | null = null
    const where: string[] = [], args: unknown[] = []
    const arg = (v: unknown) => `$${args.push(v)}`
    const go = async () => {
      const to = set ? Object.entries(set).map(([k, v]) => `${k} = ${arg(v)}`).join(", ") : ""
      const cond = where.length ? ` where ${where.join(" and ")}` : ""
      return { data: (await db.query(set ? `update public.${table} set ${to}${cond}` : `select * from public.${table}${cond}`, args)).rows, error: null }
    }
    const q = {
      select: () => q, order: () => q, limit: () => q,
      update: (v: Record<string, unknown>) => { set = v; return q },
      eq: (c: string, v: unknown) => { where.push(`${c} = ${arg(v)}`); return q },
      is: (c: string) => { where.push(`${c} is null`); return q },
      in: (c: string, v: unknown[]) => { where.push(`${c} = any(${arg(v)}::uuid[])`); return q },
      maybeSingle: async () => ({ data: (await go()).data[0] ?? null, error: null }),
      then: (ok: (r: unknown) => unknown, no: (e: unknown) => unknown) => go().then(ok, no),
    }
    return q
  }
  const rpc = async (_: string, p: { p_workspace: string; p_every: number; p_pence: number }) =>
    ({ data: (await db.query(`select * from public.referral_paid($1, $2, $3)`, [p.p_workspace, p.p_every, p.p_pence])).rows, error: null })
  return { from, rpc } as unknown as Parameters<typeof settleReferrals>[0]
}
const plan = (ws: string, status = "active", ending = false) => db.query(`insert into public.practice_plans (workspace_id, stripe_customer_id, status, cancel_at_period_end) values ($1, $2, $3, $4)
  on conflict (workspace_id) do update set status = $3, cancel_at_period_end = $4`, [ws, `cus_${ws}`, status, ending])
const settle = (ws: string) => settleReferrals(admin(), ws, `cus_${ws}`)
const given = () => fake.calls.filter((c) => c.method === "POST")

describe("money off", () => {
  beforeEach(async () => { for (const n of [2, 3, 4]) await plan(await join(n)) })
  const joined = async () => (await db.query<{ id: string }>(`select id from public.workspaces where handle <> 'jess' order by handle`)).rows.map((r) => r.id)
  const row = async () => (await db.query<{ credit_pence: number }>(`select credit_pence from public.practice_plans where workspace_id = $1`, [jess])).rows[0]

  it("goes on the referrer's Stripe balance once, when the third coach has really paid", async () => {
    await plan(jess)
    fake.bills = [{ amount_paid: 0 }]
    for (const ws of await joined()) await settle(ws)
    expect(await counts()).toEqual({ joined: 3, paid: 0 })
    fake.bills = [{ amount_paid: 200 }]
    for (const ws of await joined()) { await settle(ws); await settle(ws) }
    await settle(jess)
    expect(given()).toEqual([expect.objectContaining({ path: `customers/cus_${jess}/balance_transactions`, key: `referral-${jess}-1`, params: expect.objectContaining({ amount: -REWARD_PENCE, currency: "gbp" }) })])
    expect((await row()).credit_pence).toBe(REWARD_PENCE)
  })

  it("waits until they're on Pro, and not leaving", async () => {
    fake.bills = [{ amount_paid: 200 }]
    for (const ws of await joined()) await settle(ws)
    await plan(jess, "active", true); await settle(jess)
    expect(given()).toHaveLength(0)
    await plan(jess); await settle(jess)
    expect(given()).toHaveLength(1)
  })

  it("isn't given again if we were cut off before writing it down", async () => {
    await plan(jess)
    fake.bills = [{ amount_paid: 200 }]
    for (const ws of await joined()) await settle(ws)
    await db.query(`update public.referral_rewards set applied_at = null`)
    await settle(jess)
    expect(given()).toHaveLength(1)
    expect((await db.query(`select 1 from public.referral_rewards where applied_at is null`)).rows).toHaveLength(0)
  })
})

describe("the link and the sums", () => {
  it("is their profile address on the website", () => {
    expect(referralLink("jess-carter")).toBe("https://www.ourpractice.co/?ref=jess-carter")
    expect(referralCode(" Jess-Carter ")).toBe("jess-carter")
    for (const bad of [null, "", "a", "../home", "jess carter", "a&next=//x"]) expect(referralCode(bad)).toBeNull()
  })
  it("starts again after each reward", () => {
    expect([0, 1, 2, 3, 4].map((n) => referralProgress(n).left)).toEqual([3, 2, 1, 3, 2])
    expect(REFERRALS_NEEDED).toBe(3)
  })
  it("never takes a bill below nothing", () => {
    expect(nextBill(1600, 1000)).toEqual({ due: 600, off: 1000 })
    expect(nextBill(200, 1000)).toEqual({ due: 0, off: 200 })
    expect(nextBill(200, 0)).toEqual({ due: 200, off: 0 })
  })
})
