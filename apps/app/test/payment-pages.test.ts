import { beforeAll, describe, expect, it } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
type Page = { practice: { name: string }; amount_pence: number; status: string; card: boolean; bank: { account_number: string } | null; reference: string; interval: string | null; transfer_sent: boolean }

let db: TestDb
let ws: string, client: string
const run = <T,>(userId: string | null, sql: string, params: unknown[] = []) => asUser(db, userId, () => db.query<T>(sql, params))
const page = async (t: string) => (await run<{ p: Page | null }>(null, `select public.get_payment_request($1) as p`, [t])).rows[0].p
const sent = async (t: string) => (await run<{ p: boolean }>(null, `select public.mark_transfer_sent($1) as p`, [t])).rows[0].p
const request = async (ways: string, status = "open") => (await run<{ id: string; pay_token: string }>(COACH,
  `insert into public.invoices (workspace_id, client_id, description, amount_pence, ways, status, reference) values ($1, $2, '10 PT sessions', 45000, $3, $4, 'WALSH-AB12') returning id, pay_token`, [ws, client, ways, status])).rows[0]

beforeAll(async () => {
  db = await createTestDb()
  await createUser(db, COACH, "Rob Coach")
  await createUser(db, OTHER, "Other Coach")
  ws = (await run<{ id: string }>(COACH, `select public.create_workspace('Rob Coaching', 'rob') as id`)).rows[0].id
  client = (await run<{ id: string }>(COACH, `insert into public.clients (workspace_id, name, email) values ($1, 'Dan Walsh', 'dan@example.com') returning id`, [ws])).rows[0].id
  await run(COACH, `insert into public.bank_accounts (workspace_id, kind, account_name, sort_code, account_number) values ($1, 'uk', 'Rob Coach', '040004', '12345678')`, [ws])
})

describe("payment pages", () => {
  it("show who, what for, how much and the bank details, and nothing about the client", async () => {
    const r = await request("{card,bank}")
    const p = await page(r.pay_token)
    expect(p).toMatchObject({ practice: { name: "Rob Coaching" }, amount_pence: 45000, status: "open", bank: { account_number: "12345678" }, reference: "WALSH-AB12", interval: null })
    for (const secret of ["Dan", "dan@example.com", client, r.id, ws]) expect(JSON.stringify(p)).not.toContain(secret)
  })

  it("carry the coach's look, and their note until it's paid", async () => {
    await run(COACH, `update public.workspaces set profile_accent = '#2f6b4f', profile_appearance = 'dark', payment_note = 'Due before your first session.' where id = $1`, [ws])
    expect(await page((await request("{bank}")).pay_token)).toMatchObject({ theme: { accent: "#2f6b4f", appearance: "dark" }, note: "Due before your first session." })
    expect(await page((await request("{bank}", "paid")).pay_token)).toMatchObject({ note: null })
    await expect(run(null, `select public.practice_look(w) from public.workspaces w`)).rejects.toThrow()
    await expect(run(COACH, `update public.workspaces set payment_note = repeat('a', 301) where id = $1`, [ws])).rejects.toThrow()
  })

  it("offer only the ways the coach chose, and card only once Stripe is ready", async () => {
    const both = await request("{card,bank}"), bank = await request("{bank}"), card = await request("{card}")
    expect((await page(both.pay_token))?.card).toBe(false)
    await db.query(`insert into public.stripe_accounts (workspace_id, account_id, charges_enabled) values ($1, 'acct_1', true)`, [ws])
    expect((await page(both.pay_token))?.card).toBe(true)
    expect((await page(bank.pay_token))?.card).toBe(false)
    expect((await page(card.pay_token))?.bank).toBeNull()
  })

  it("stop giving out bank details once paid or voided", async () => {
    for (const status of ["paid", "void"]) expect(await page((await request("{card,bank}", status)).pay_token)).toMatchObject({ status, card: false, bank: null })
  })

  it("don't exist for payments recorded by hand, drafts or unknown links", async () => {
    expect(await page((await request("{}")).pay_token)).toBeNull()
    expect(await page((await request("{bank}", "draft")).pay_token)).toBeNull()
    expect(await page("00000000-0000-4000-8000-000000000000")).toBeNull()
  })

  it("let the client say they've sent it once, without marking it paid", async () => {
    const r = await request("{bank}")
    expect([await sent(r.pay_token), await sent(r.pay_token)]).toEqual([true, false])
    expect(await page(r.pay_token)).toMatchObject({ status: "open", transfer_sent: true })
    expect(await sent((await request("{card}")).pay_token)).toBe(false)
    expect(await sent((await request("{bank}", "void")).pay_token)).toBe(false)
  })

  it("keep their links private to the practice", async () => {
    for (const user of [OTHER, null]) expect((await run(user, `select pay_token from public.invoices`)).rows).toEqual([])
  })
})
