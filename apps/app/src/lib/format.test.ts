import { describe, expect, it } from "vitest"
import { formatMoney, formatWhen, initials, periodStarts } from "./format"

describe("format", () => {
  it("formats money without needless pence", () => {
    expect(formatMoney(15000)).toBe("£150")
    expect(formatMoney(1250)).toBe("£12.50")
  })
  it("says today and tomorrow", () => {
    const now = new Date("2026-12-14T10:00:00Z")
    expect(formatWhen("2026-12-14T18:00:00Z", "Europe/London", now)).toBe("Today 18:00")
    expect(formatWhen("2026-12-15T09:30:00Z", "Europe/London", now)).toBe("Tomorrow 09:30")
    expect(formatWhen("2026-12-16T07:00:00Z", "Europe/London", now)).toBe("Wed 16 Dec 07:00")
  })
  it("makes initials", () => {
    expect(initials("Dan Walsh")).toBe("DW")
    expect(initials("Hannah")).toBe("H")
    expect(initials("Ella Rose Brooks")).toBe("EB")
  })
})

describe("periodStarts", () => {
  it("finds local midnight, Monday and the first of the month in London across BST", () => {
    // Wednesday 2 July 2025, 10:00 in London (09:00 UTC, BST)
    const p = periodStarts(new Date("2025-07-02T09:00:00Z"), "Europe/London")
    expect(p.today.toISOString()).toBe("2025-07-01T23:00:00.000Z")
    expect(p.week.toISOString()).toBe("2025-06-29T23:00:00.000Z")
    expect(p.month.toISOString()).toBe("2025-06-30T23:00:00.000Z")
    expect(p.nextMonth.toISOString()).toBe("2025-07-31T23:00:00.000Z")
  })
  it("works in winter time", () => {
    const p = periodStarts(new Date("2025-12-14T12:00:00Z"), "Europe/London")
    expect(p.week.toISOString()).toBe("2025-12-08T00:00:00.000Z")
    expect(p.tomorrow.toISOString()).toBe("2025-12-15T00:00:00.000Z")
  })
})
