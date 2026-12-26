import { afterEach, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/env", () => ({ env: { supabaseUrl: "https://db.test", supabaseKey: "public" } }))

import { aiGrants, assistantOf, endAiGrant } from "@/lib/phone-ai"
import { withPhoneToken } from "@/lib/phone-token"

const answer = (body: unknown, status = 200) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })))
afterEach(() => vi.unstubAllGlobals())

it("asks for a coach's own connected apps, with their own token", async () => {
  const grant = { client: { id: "a", name: "Claude" }, granted_at: "2026-12-20T10:00:00Z" }
  answer([grant, { client: null }])
  expect(await withPhoneToken("theirs", aiGrants)).toEqual([grant])
  expect(fetch).toHaveBeenCalledWith("https://db.test/auth/v1/user/oauth/grants", expect.objectContaining({ method: "GET", headers: { apikey: "public", authorization: "Bearer theirs" } }))
})

it("says none when it can't tell", async () => {
  answer({ msg: "not enabled" }, 404)
  expect(await aiGrants()).toEqual([])
})

it("disconnects one, and only says so if it did", async () => {
  answer({})
  expect(await withPhoneToken("theirs", () => endAiGrant("a b"))).toBe(true)
  expect(vi.mocked(fetch).mock.calls[0][0]).toBe("https://db.test/auth/v1/user/oauth/grants?client_id=a%20b")
  answer({}, 500)
  expect(await endAiGrant("a")).toBe(false)
})

it("knows which assistant is which", () => {
  expect(["Claude", "ChatGPT", "OpenAI", "Cursor"].map(assistantOf)).toEqual(["claude", "chatgpt", "chatgpt", null])
})
