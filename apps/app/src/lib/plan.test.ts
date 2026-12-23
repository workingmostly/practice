import { describe, expect, it } from "vitest"
import { gateFor, isLive, paidSeats, planCost, pounds, roomFor } from "./plan"

describe("what a practice pays", () => {
  it("matches the website: two free, £2 each after, £100 at most", () => {
    expect([0, 1, 2, 3, 12, 52, 53, 300].map((n) => planCost(n))).toEqual([0, 0, 0, 200, 2000, 10000, 10000, 10000])
    expect(paidSeats(300)).toBe(50)
  })
  it("charges for seats held empty, and nothing more as they fill", () => {
    expect([0, 2, 5, 6].map((n) => planCost(n, 3))).toEqual([600, 600, 600, 800])
    expect([2, 5, 6].map((n) => roomFor(n, 3))).toEqual([5, 5, 6])
    expect(planCost(0, 80)).toBe(10000)
  })
  it("writes prices without empty pence", () => {
    expect([200, 640, 0].map(pounds)).toEqual(["£2", "£6.40", "£0"])
  })
  it("treats a payment being retried as live, and an ended plan as not", () => {
    expect(["active", "past_due", "canceled", "unpaid", "incomplete", null].map(isLive)).toEqual([true, true, false, false, false, false])
  })
})

describe("gateFor", () => {
  it("asks for a card at the third client, not before", () => {
    expect(gateFor(1, false, 1)).toBeNull()
    expect(gateFor(2, false, 1)).toEqual({ kind: "upgrade", active: 2, adding: 1 })
    expect(gateFor(0, false, 3)).toEqual({ kind: "upgrade", active: 0, adding: 3 })
  })
  it("never stops someone adding nobody active, even over the limit", () => {
    expect(gateFor(5, false, 0)).toBeNull()
  })
  it("on a paid plan, checks before several at once, only when the price changes", () => {
    expect(gateFor(4, true, 1)).toBeNull()
    expect(gateFor(4, true, 6)).toEqual({ kind: "confirm", active: 4, adding: 6, reserved: 0 })
    expect(gateFor(4, true, 6, true)).toBeNull()
    expect(gateFor(60, true, 6)).toBeNull()
    // Room for all of them already.
    expect(gateFor(4, true, 6, false, 8)).toBeNull()
  })
})
