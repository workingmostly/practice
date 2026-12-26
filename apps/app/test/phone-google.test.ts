import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("next/server", async (real) => ({ ...await real<typeof import("next/server")>(), connection: async () => {} }))
vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth: { getClaims: async () => ({ data: null }) } }) }))
const m = vi.hoisted(() => ({ role: "owner", row: null as null | { status: string; account_label: string | null }, connect: vi.fn(), disconnect: vi.fn() }))
vi.mock("@/lib/dal", () => ({
  getUser: vi.fn(async () => ({ id: "u" })), hasAccess: vi.fn(async () => true),
  getScope: async () => {
    const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: m.row, error: null }) }
    return { supabase: { from: () => q }, wsId: "ws", workspace: { role: m.role } }
  },
}))
vi.mock("@/lib/google", () => ({ googleConfigured: () => true, googleAuthUrl: (state: string) => `https://google.test/?state=${state}`, GOOGLE_STATE_COOKIE: "g", safeNext: () => "/settings" }))
vi.mock("@/lib/google-calendar", () => ({ connectGoogle: m.connect }))
vi.mock("@/app/(app)/settings/actions", () => ({ disconnect: m.disconnect }))
vi.mock("@/lib/phone", async () => {
  class PhoneError extends Error { constructor(public status: number, message: string) { super(message) } }
  return { PhoneError, forPhone: (run: unknown) => run, bodyOf: (r: Request) => r.json(), unknownChange: () => new PhoneError(400, "no") }
})

import { GET as callback } from "@/app/api/google/callback/route"
import * as route from "@/app/api/phone/google/route"
import { proxy } from "@/proxy"

type Run = (req: Request) => Promise<unknown>
const { POST, PUT, DELETE } = route as unknown as Record<"POST" | "PUT" | "DELETE", Run>
const ask = (body: object) => new Request("https://app.test/", { method: "POST", body: JSON.stringify(body) })
const state = "a".repeat(32)

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://db.test"; process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "k"; process.env.NEXT_PUBLIC_SITE_URL = "https://app.test"
  m.role = "owner"; m.row = null; m.connect.mockReset().mockResolvedValue("connected"); m.disconnect.mockReset()
})

describe("connecting Google Calendar from the iPhone app", () => {
  it("marks the trip as the app's, and only takes a real random state", async () => {
    expect(await POST(ask({ state }))).toEqual({ url: `https://google.test/?state=app.${state}` })
    for (const bad of ["short", "has spaces in it, which is not right", null]) await expect(POST(ask({ state: bad }))).rejects.toMatchObject({ status: 400 })
  })

  it("comes back to the app without being used on the way", async () => {
    const back = await callback(new NextRequest(`https://app.test/api/google/callback?code=abc&state=app.${state}&scope=x`))
    expect(back.headers.get("location")).toBe(`co.ourpractice.app://back?code=abc&state=app.${state}`)
    expect(m.connect).not.toHaveBeenCalled()
  })

  it("isn't sent to sign in on the web, though the web's own trips still are", async () => {
    const via = (s: string) => proxy(new NextRequest(`https://app.test/api/google/callback?code=abc&state=${s}`))
    expect((await via(`app.${state}`)).headers.get("location")).toBeNull()
    expect((await via(state)).headers.get("location")).toContain("/login")
  })

  it("is finished for whoever is signed in to the app, and says what went wrong", async () => {
    m.row = { status: "connected", account_label: "jess@gmail.test" }
    expect(await PUT(ask({ code: "abc" }))).toMatchObject({ state: "on", account: "jess@gmail.test" })
    expect(m.connect).toHaveBeenCalledWith("ws", "abc")
    m.connect.mockResolvedValue("calendar")
    await expect(PUT(ask({ code: "abc" }))).rejects.toMatchObject({ status: 422, message: expect.stringContaining("calendar box") })
  })

  it("is only the owner's to change", async () => {
    m.role = "coach"
    for (const run of [() => POST(ask({ state })), () => PUT(ask({ code: "abc" })), () => DELETE(ask({}))]) await expect(run()).rejects.toMatchObject({ status: 403 })
    expect(m.connect).not.toHaveBeenCalled(); expect(m.disconnect).not.toHaveBeenCalled()
  })
})
