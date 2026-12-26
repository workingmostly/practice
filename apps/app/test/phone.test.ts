import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/data/plan", () => ({ getPlan: vi.fn() }))
const state = vi.hoisted(() => ({ claims: null as Record<string, unknown> | null, access: true, practice: true, seen: [] as unknown[] }))
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    const q = { select: () => q, eq: () => q, limit: () => q, maybeSingle: async () => ({ data: state.practice ? { workspace_id: "w" } : null, error: null }) }
    return { from: () => q, auth: { getClaims: async (jwt: unknown) => { state.seen.push(jwt); return { data: state.claims ? { claims: state.claims } : null } } } }
  },
}))
vi.mock("@/lib/dal", () => ({ getUser: async () => ({ id: "u" }), hasAccess: async () => state.access, getScope: vi.fn() }))

import { bodyOf, forPhone, idOf, notFound, waysToReach } from "@/lib/phone"
import { phoneToken } from "@/lib/phone-token"

const work = vi.fn(async (): Promise<unknown> => ({ hello: phoneToken() }))
const ask = async (authorization?: string) => {
  const res = await forPhone(work)(new Request("http://localhost/api/phone/home", { headers: authorization ? { authorization } : {} }), undefined)
  return { status: res.status, body: await res.json(), headers: res.headers }
}

beforeEach(() => {
  Object.assign(state, { claims: { sub: "u", role: "authenticated" }, access: true, practice: true, seen: [] })
  work.mockClear()
})

describe("the iPhone app's requests", () => {
  it("need a token, even with the website's cookies", async () => {
    for (const header of [undefined, "", "Basic abc", "Bearer ", "Bearer a b"]) expect(await ask(header)).toMatchObject({ status: 401, body: { code: "sign_in" } })
    expect(work).not.toHaveBeenCalled()
  })

  it("need a coach's own sign-in", async () => {
    for (const claims of [null, { role: "authenticated" }, { sub: "u", role: "anon" }, { sub: "u", role: "service_role" }]) {
      state.claims = claims
      expect(await ask("Bearer t")).toMatchObject({ status: 401, body: { code: "sign_in" } })
    }
    expect(work).not.toHaveBeenCalled()
  })

  it("refuse tokens given to AI apps", async () => {
    state.claims = { sub: "u", role: "authenticated", client_id: "chatgpt" }
    expect(await ask("Bearer t")).toMatchObject({ status: 401, body: { code: "sign_in" } })
    expect(work).not.toHaveBeenCalled()
  })

  it("wait for approval, and for a practice", async () => {
    state.access = false
    expect(await ask("Bearer t")).toMatchObject({ status: 403, body: { code: "waiting" } })
    state.access = true
    state.practice = false
    expect(await ask("Bearer t")).toMatchObject({ status: 403, body: { code: "setup" } })
    expect(work).not.toHaveBeenCalled()
  })

  it("run as whoever sent the token, and it's forgotten afterwards", async () => {
    const [a, b] = await Promise.all([ask("Bearer one"), ask("Bearer two")])
    expect([a.body, b.body]).toEqual([{ hello: "one" }, { hello: "two" }])
    expect(state.seen.sort()).toEqual(["one", "two"])
    expect(a.headers.get("cache-control")).toBe("no-store")
    expect(phoneToken()).toBeUndefined()
  })

  it("say what went wrong without giving away how", async () => {
    work.mockRejectedValueOnce(notFound("client"))
    expect(await ask("Bearer t")).toMatchObject({ status: 404, body: { code: "gone" } })
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {})
    work.mockRejectedValueOnce(new Error("relation clients does not exist"))
    const res = await ask("Bearer t")
    expect(res).toMatchObject({ status: 500, body: { code: null } })
    expect(JSON.stringify(res.body)).not.toContain("relation")
    quiet.mockRestore()
  })

  it("only take JSON objects and real ids", async () => {
    const send = (body: string) => bodyOf(new Request("http://localhost", { method: "POST", body }))
    await expect(send("[]")).rejects.toMatchObject({ status: 400 })
    await expect(send("nope")).rejects.toMatchObject({ status: 400 })
    await expect(send('{"a":1}')).resolves.toEqual({ a: 1 })
    await expect(idOf({ params: Promise.resolve({ id: "1 or 1=1" }) }, "client")).rejects.toMatchObject({ status: 404 })
  })
})

describe("ways to reach a client", () => {
  it("start with the one they prefer, once each", () => {
    const c = { preferred_contact: "whatsapp", contact_handle: null, email: "tom@example.com", phone: "07700 900999" }
    expect(waysToReach(c).map((w) => w.method)).toEqual(["whatsapp", "phone", "sms", "email"])
    expect(waysToReach({ ...c, preferred_contact: "email" }).map((w) => w.method)).toEqual(["email", "phone", "sms"])
    expect(waysToReach({ preferred_contact: "whatsapp", contact_handle: null, email: null, phone: null })).toEqual([])
  })
})
