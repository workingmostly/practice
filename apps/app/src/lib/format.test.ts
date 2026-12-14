import { describe, expect, it } from "vitest"
import { formatMoney, formatWhen, initials } from "./format"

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
    expect(initials("Sam Moore")).toBe("SM")
    expect(initials("Priya")).toBe("P")
    expect(initials("Ella Rose Brooks")).toBe("EB")
  })
})
