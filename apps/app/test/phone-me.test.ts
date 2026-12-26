import { beforeEach, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
const { state } = vi.hoisted(() => ({ state: { workspace: {} as Record<string, unknown>, identity: null as Record<string, unknown> | null } }))
vi.mock("@/lib/dal", () => {
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: state.identity }) }
  return {
    getUser: async () => ({ id: "u", name: "Jess Carter", email: "jess@example.com", avatarUrl: null }),
    getWorkspace: async () => state.workspace,
    getScope: async () => ({ supabase: { from: () => query }, wsId: "w", workspace: state.workspace }),
  }
})
vi.mock("@/lib/data/plan", () => ({ getPlan: async () => ({ live: true }) }))
vi.mock("@/lib/nav-meta", () => ({ getNavMeta: async () => ({ inbox: 2 }) }))
vi.mock("@/lib/env", () => ({ env: { siteUrl: "https://app.example.com" } }))
vi.mock("@/lib/phone", () => ({ forPhone: (work: () => unknown) => work }))

const { GET } = await import("@/app/api/phone/me/route")
const me = () => (GET as unknown as () => Promise<Record<string, unknown>>)()
const checked = { status: "verified", evidence: null, requested_at: null, checked_name: "Jess Carter Coaching", reviewed_at: "2026-12-01T09:30:00.123456+00:00", review_note: null }

beforeEach(() => {
  state.workspace = { name: "Jess Carter Coaching", handle: "jess", coaches: [], founder: false, profile_published: true }
  state.identity = null
})

it("has neither mark to start with", async () => {
  expect(await me()).toMatchObject({ practice: "Jess Carter Coaching", pro: true, founder: false, verifiedAt: null })
})
it("says when they were verified, and that they were here early", async () => {
  state.workspace.founder = true
  state.identity = checked
  expect(await me()).toMatchObject({ founder: true, verifiedAt: "2026-12-01T09:30:00.123Z" })
})
it("drops the tick while it's being checked, or once the practice has another name", async () => {
  state.identity = { ...checked, status: "pending" }
  expect((await me()).verifiedAt).toBeNull()
  state.identity = checked
  state.workspace.name = "Someone Famous"
  expect((await me()).verifiedAt).toBeNull()
})
