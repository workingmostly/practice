import { describe, expect, it } from "vitest"
import { addInterval, fromStripeStatus, monthlyPence, transferReference } from "./subscriptions"

describe("addInterval", () => {
  it("adds weeks and 4 weeks", () => {
    expect(addInterval("2026-12-28", "week")).toBe("2027-01-04")
    expect(addInterval("2026-12-20", "four_weeks")).toBe("2027-01-17")
  })
  it("keeps the day of the month, or the month's last day", () => {
    expect(addInterval("2026-12-20", "month")).toBe("2027-01-20")
    expect(addInterval("2027-01-31", "month")).toBe("2027-02-28")
    expect(addInterval("2028-01-31", "month")).toBe("2028-02-29")
    expect(addInterval("2027-03-31", "month")).toBe("2027-04-30")
  })
})

describe("monthlyPence", () => {
  it("averages to a month", () => {
    expect(monthlyPence(12000, "month")).toBe(12000)
    expect(monthlyPence(12000, "four_weeks")).toBe(13000)
    expect(monthlyPence(3000, "week")).toBe(13000)
  })
})

describe("fromStripeStatus", () => {
  it("maps Stripe's statuses", () => {
    expect(fromStripeStatus("active", false)).toBe("active")
    expect(fromStripeStatus("trialing", false)).toBe("active")
    expect(fromStripeStatus("active", true)).toBe("paused")
    expect(fromStripeStatus("past_due", false)).toBe("past_due")
    expect(fromStripeStatus("unpaid", false)).toBe("past_due")
    expect(fromStripeStatus("incomplete", false)).toBe("pending")
    expect(fromStripeStatus("canceled", false)).toBe("cancelled")
  })
})

describe("transferReference", () => {
  it("is the surname and four characters, within 18", () => {
    const r = transferReference("Jess Carter-Smith")
    expect(r).toMatch(/^CARTERSMITH-[A-Z2-9]{4}$/)
    expect(transferReference(null)).toMatch(/^PAY-/)
    expect(transferReference("A Verylongsurnameindeed").length).toBeLessThanOrEqual(18)
  })
})
