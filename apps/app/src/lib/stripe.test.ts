import { createHmac } from "node:crypto"
import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
const { verifyStripeSignature } = await import("./stripe")

describe("verifyStripeSignature", () => {
  const secret = "whsec_test"
  const payload = '{"id":"evt_1"}'
  const sign = (t: number, body = payload) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`

  it("accepts a fresh, correct signature", () => {
    expect(verifyStripeSignature(payload, sign(Math.floor(Date.now() / 1000)), secret)).toBe(true)
  })
  it("rejects a tampered body, an old timestamp and a missing header", () => {
    const now = Math.floor(Date.now() / 1000)
    expect(verifyStripeSignature('{"id":"evt_2"}', sign(now), secret)).toBe(false)
    expect(verifyStripeSignature(payload, sign(now - 3600), secret)).toBe(false)
    expect(verifyStripeSignature(payload, null, secret)).toBe(false)
  })
})
