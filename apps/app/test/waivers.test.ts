import { ALL_OFFERS, type Offer, type Offers } from "@/lib/offers"
import { beforeAll, describe, expect, it } from "vitest"
import { defaultWaiver, waiverConsent, waiverParty, waiverRights, waiverState, type SharedWaiver } from "../src/lib/waivers"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const QUESTIONS = [{ id: "heart", text: "Heart?" }, { id: "injury", text: "Injury?" }]

let db: TestDb
let ws: string
type Row = { id: string; health: string; answers: { id: string; yes: boolean; detail: string | null }[] | null; needs_review: boolean; document: Record<string, unknown>; signer_name: string }

const q = async <T,>(user: string | null, sql: string, params: unknown[] = []) => (await asUser(db, user, () => db.query<T>(sql, params))).rows
const link = async (token: string) => (await q<{ p: SharedWaiver | null }>(null, `select public.get_shared_waiver($1) as p`, [token]))[0].p
const NO = { heart: { yes: false }, injury: { yes: false } }
const sign = async (token: string, o: { version?: number; answers?: unknown; consent?: boolean; as?: string; name?: string } = {}) => {
  const version = o.version ?? (await link(token))?.version ?? 1
  return q(null, `select public.sign_shared_waiver($1, $2, $3, $4, $5::jsonb, $6, '', '')`,
    [token, version, o.name ?? "Dan Walsh", o.as ?? "self", o.answers === null ? null : JSON.stringify(o.answers ?? NO), o.consent ?? true])
}
const newClient = async (name = "Dan Walsh") =>
  (await q<{ id: string; waiver_token: string }>(COACH, `insert into public.clients (workspace_id, name, status) values ($1, $2, 'lead') returning id, waiver_token`, [ws, name]))[0]
const signed = (client: string, user = COACH) => q<Row>(user, `select * from public.signed_waivers where client_id = $1 order by signed_at desc`, [client])

beforeAll(async () => {
  db = await createTestDb()
  await createUser(db, COACH, "Rob")
  await createUser(db, OTHER, "Other")
  ws = (await q<{ id: string }>(COACH, `select public.create_workspace('Rob Coaching', 'rob') as id`))[0].id
  await q(OTHER, `select public.create_workspace('Other PT', 'other-pt') as id`)
})

describe("waivers", () => {
  it("can't be opened or signed until the coach has chosen one", async () => {
    const c = await newClient()
    expect(await link(c.waiver_token)).toBeNull()
    await expect(sign(c.waiver_token)).rejects.toThrow(/not found/)
    await q(COACH, `insert into public.waivers (workspace_id, agreement, questions) values ($1, 'Exercise has risks.', $2)`, [ws, JSON.stringify(QUESTIONS)])
    expect(await link(c.waiver_token)).toMatchObject({ client: "Dan", practice: "Rob Coaching", version: 1, signed: null })
  })

  it("always show the rights and consent wording, matching the preview", async () => {
    const p = await link((await newClient()).waiver_token)
    expect(p?.rights).toBe(waiverRights("Rob Coaching"))
    expect(p?.party).toBe(waiverParty("Rob Coaching"))
    expect(p?.consent).toBe(waiverConsent("Rob Coaching"))
  })

  it("keep exactly what was signed, even after the coach changes the wording", async () => {
    const c = await newClient()
    await sign(c.waiver_token)
    await q(COACH, `update public.waivers set agreement = 'New wording.' where workspace_id = $1`, [ws])
    const [s] = await signed(c.id)
    expect(s).toMatchObject({ health: "shared", needs_review: false, document: { agreement: "Exercise has risks.", rights: waiverRights("Rob Coaching"), party: waiverParty("Rob Coaching"), client: "Dan Walsh" } })
    const p = await link(c.waiver_token)
    expect(p?.version).toBe(2)
    expect(p?.signed?.agreement).toBe("Exercise has risks.")
  })

  it("won't take a signature for wording the client hasn't seen", async () => {
    await expect(sign((await newClient()).waiver_token, { version: 1 })).rejects.toThrow(/wording changed/)
  })

  it("need every question answered, and consent, before storing health answers", async () => {
    const c = await newClient()
    await expect(sign(c.waiver_token, { answers: { heart: { yes: false } } })).rejects.toThrow(/question missed/)
    await expect(sign(c.waiver_token, { answers: { ...NO, heart: { yes: "maybe" } } })).rejects.toThrow(/question missed/)
    await expect(sign(c.waiver_token, { consent: false })).rejects.toThrow(/consent needed/)
    expect(await signed(c.id)).toHaveLength(0)
  })

  it("can be signed without sharing health answers, and tell the coach to ask", async () => {
    const c = await newClient()
    await sign(c.waiver_token, { answers: null, consent: false })
    expect((await signed(c.id))[0]).toMatchObject({ health: "talk", answers: null, needs_review: true, document: { consent: null } })
  })

  it("flag a yes for the coach, who can mark it talked through; the link never shows it", async () => {
    const c = await newClient()
    await sign(c.waiver_token, { answers: { heart: { yes: false, detail: "ignored" }, injury: { yes: true, detail: " Bad knee " } } })
    const [s] = await signed(c.id)
    expect(s.needs_review).toBe(true)
    expect(s.answers).toEqual([{ id: "heart", text: "Heart?", yes: false, detail: null }, { id: "injury", text: "Injury?", yes: true, detail: "Bad knee" }])
    expect(JSON.stringify(await link(c.waiver_token))).not.toContain("Bad knee")
    const review = async (user: string) => (await q<{ ok: boolean }>(user, `select public.review_waiver($1) as ok`, [s.id]))[0].ok
    expect(await review(OTHER)).toBe(false)
    expect(await review(COACH)).toBe(true)
    expect((await signed(c.id))[0].needs_review).toBe(false)
  })

  it("delete every health answer when consent is withdrawn, but keep that they signed", async () => {
    const c = await newClient()
    await sign(c.waiver_token, { answers: { ...NO, injury: { yes: true, detail: "Knee" } } })
    await sign(c.waiver_token)
    await q(null, `select public.withdraw_shared_waiver($1)`, [c.waiver_token])
    const rows = await signed(c.id)
    expect(rows).toHaveLength(2)
    for (const r of rows) expect(r).toMatchObject({ health: "withdrawn", answers: null, needs_review: true, signer_name: "Dan Walsh" })
  })

  it("can't be added, changed or deleted by the coach, or seen by anyone else", async () => {
    const c = await newClient()
    await sign(c.waiver_token, { as: "guardian", name: "Pat Walsh" })
    const [s] = await signed(c.id)
    await q(COACH, `update public.signed_waivers set signer_name = 'Someone Else' where id = $1`, [s.id])
    await q(COACH, `delete from public.signed_waivers where id = $1`, [s.id])
    expect((await signed(c.id))[0]).toMatchObject({ signer_name: "Pat Walsh", signed_as: "guardian" })
    await expect(q(COACH, `insert into public.signed_waivers (workspace_id, client_id, signer_name, signed_as, document, health) values ($1, $2, 'Fake', 'self', '{}', 'none')`, [ws, c.id])).rejects.toThrow(/row-level security/)
    expect(await signed(c.id, OTHER)).toHaveLength(0)
    expect(await q(null, `select * from public.signed_waivers`)).toHaveLength(0)
    await expect(q(null, `select public.review_waiver($1)`, [s.id])).rejects.toThrow(/permission denied/)
  })

  it("keep a drawn signature with what was signed, but never give it out from the link", async () => {
    const c = await newClient()
    const v = (await link(c.waiver_token))!.version
    const draw = (path: string) => q(null, `select public.sign_shared_waiver($1, $2, 'Dan Walsh', 'self', null, false, '', '', $3)`, [c.waiver_token, v, path])
    await expect(draw('M0 0"/><script>')).rejects.toThrow(/bad signature/)
    await draw("M10 10Q20 20 25 15L30 10")
    expect((await signed(c.id))[0].document).toMatchObject({ signature: "M10 10Q20 20 25 15L30 10" })
    expect(JSON.stringify(await link(c.waiver_token))).not.toContain("M10 10Q")
    await sign(c.waiver_token)
    expect((await signed(c.id)).filter((s) => "signature" in s.document)).toHaveLength(1)
  })

  it("need a drawn signature only when the coach asks for one, without anyone signing again", async () => {
    const c = await newClient()
    const before = await link(c.waiver_token)
    expect(before?.draw).toBe(false)
    await sign(c.waiver_token)
    await q(COACH, `update public.waivers set draw_signature = true where workspace_id = $1`, [ws])
    expect(await link(c.waiver_token)).toMatchObject({ draw: true, version: before!.version, signed: { name: "Dan Walsh" } })
    await expect(sign(c.waiver_token)).rejects.toThrow(/signature needed/)
    await q(null, `select public.sign_shared_waiver($1, $2, 'Dan Walsh', 'self', null, false, '', '', 'M10 10L30 10')`, [c.waiver_token, before!.version])
    expect(await signed(c.id)).toHaveLength(2)
    await q(COACH, `update public.waivers set draw_signature = false where workspace_id = $1`, [ws])
  })

  it("stop working for archived clients, and after too many in a day", async () => {
    const c = await newClient()
    for (let i = 0; i < 10; i++) await sign(c.waiver_token)
    await expect(sign(c.waiver_token)).rejects.toThrow(/too many/)
    await q(COACH, `update public.clients set status = 'archived' where id = $1`, [c.id])
    expect(await link(c.waiver_token)).toBeNull()
  })
})

describe("the starting waiver", () => {
  it("asks about food only for nutrition, and movement only for training", () => {
    const ids = (...o: Offer[]) => defaultWaiver(o).questions.map((x) => x.id)
    expect(ids("strength")).toContain("chest")
    expect(ids("strength")).not.toContain("allergy")
    expect(ids("macros")).toContain("allergy")
    expect(ids("macros")).not.toContain("chest")
    expect(new Set(ids(...ALL_OFFERS)).size).toBe(ids(...ALL_OFFERS).length)
  })

  it("never asks clients to give up a claim", () => {
    for (const o of [["conditioning"], ["supplements"], ALL_OFFERS] as Offers[]) expect(defaultWaiver(o).agreement).not.toMatch(/liab|release|waive|negligen|indemni/i)
  })
})

describe("waiverState", () => {
  const now = new Date("2027-01-10T12:00:00Z")
  it("asks again after a year, and puts anything to review first", () => {
    expect(waiverState(null, now)).toBe("unsigned")
    expect(waiverState({ signed_at: "2026-06-01T00:00:00Z", needs_review: false }, now)).toBe("signed")
    expect(waiverState({ signed_at: "2026-01-01T00:00:00Z", needs_review: false }, now)).toBe("due")
    expect(waiverState({ signed_at: "2026-01-01T00:00:00Z", needs_review: true }, now)).toBe("review")
  })
})
