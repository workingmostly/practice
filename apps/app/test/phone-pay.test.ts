import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/team", () => ({ tellTeam: vi.fn() }))
vi.mock("@/lib/checkout", () => ({ cardConfigured: () => true }))
type Sub = { id: string; metadata: Record<string, string>; latest_invoice: { confirmation_secret: { client_secret: string } } }
const m = vi.hoisted(() => ({ calls: [] as string[], unpaid: [] as unknown[], intent: {} as Record<string, unknown>, made: 0 }))
vi.mock("@/lib/stripe", () => ({
  stripe: async (method: string, path: string, body?: { metadata: Record<string, string> }) => {
    m.calls.push(`${method} ${path}`)
    if (method === "GET" && path === "subscriptions") return { data: m.unpaid, has_more: false }
    if (path === "prices" || path.startsWith("prices")) return { data: [{ id: "price_1" }], id: "price_1" }
    if (method === "POST" && path === "subscriptions") {
      const sub = { id: `sub_${++m.made}`, status: "incomplete", metadata: body!.metadata, latest_invoice: { confirmation_secret: { client_secret: `secret_${m.made}` } } }
      m.unpaid.push(sub)
      return sub
    }
    if (method === "DELETE") { m.unpaid = m.unpaid.filter((s) => `subscriptions/${(s as Sub).id}` !== path); return {} }
    if (path.startsWith("setup_intents/")) return m.intent
    return {}
  },
}))
vi.mock("@/lib/supabase/server", () => ({
  createServiceClient: () => ({
    from: (table: string) => {
      const row = table === "practice_plans" ? { workspace_id: "ws", stripe_customer_id: "cus_1", status: null, reserved: 0, checkout_session_id: null } : { bonus_free_clients: 0, unlimited: false }
      const q: Record<string, unknown> = { data: null, error: null, count: 2 }
      for (const k of ["select", "eq", "update", "upsert", "insert", "is", "in", "order", "limit"]) q[k] = () => q
      q.maybeSingle = q.single = async () => ({ data: row, error: null })
      return q
    },
  }),
}))

import { keepCard, startPlanInApp } from "@/lib/practice-billing"

const ws = { id: "ws", name: "Jess Carter Coaching" }
const secret = (r: unknown) => (r as { secret: string }).secret
beforeEach(() => { m.calls = []; m.unpaid = []; m.made = 0; process.env.STRIPE_SEAT_PRICE_ID = "price_1" })

describe("paying in the iPhone app", () => {
  it("carries on with the same payment when they try again", async () => {
    const first = secret(await startPlanInApp(ws, null, 1))
    expect(secret(await startPlanInApp(ws, null, 1))).toBe(first)
    expect(m.unpaid).toHaveLength(1)
  })

  it("ends the old one when they change how many, so both can't be paid", async () => {
    const first = secret(await startPlanInApp(ws, null, 1))
    expect(secret(await startPlanInApp(ws, null, 3))).not.toBe(first)
    expect(m.calls).toContain("DELETE subscriptions/sub_1")
    expect(m.unpaid).toHaveLength(1)
  })

  it("only keeps a card that was saved, and is theirs", async () => {
    m.intent = { status: "succeeded", customer: "cus_other", payment_method: "pm_1" }
    expect(await keepCard("ws", "seti_1")).toBe(false)
    m.intent = { status: "requires_payment_method", customer: "cus_1", payment_method: null }
    expect(await keepCard("ws", "seti_1")).toBe(false)
    expect(m.calls).not.toContain("POST customers/cus_1")
    m.intent = { status: "succeeded", customer: "cus_1", payment_method: "pm_1" }
    expect(await keepCard("ws", "seti_1")).toBe(true)
    expect(m.calls).toContain("POST customers/cus_1")
  })
})
