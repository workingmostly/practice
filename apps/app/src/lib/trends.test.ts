import { describe, expect, it } from "vitest"
import { bucket, cumulative, monthStarts, trend, weekStarts } from "./trends"

const TZ = "Europe/London"
// Sunday 20 December 2026, mid-afternoon in London.
const NOW = new Date("2026-12-20T15:00:00Z")

describe("trends", () => {
  it("makes week edges from Monday midnight, ending with next week's start", () => {
    const w = weekStarts(NOW, TZ, 3)
    expect(w.map((d) => d.toISOString())).toEqual([
      "2026-11-30T00:00:00.000Z",
      "2026-12-07T00:00:00.000Z",
      "2026-12-14T00:00:00.000Z",
      "2026-12-21T00:00:00.000Z",
    ])
  })

  it("makes month edges across a year and a clock change", () => {
    const m = monthStarts(NOW, TZ, 3)
    expect(m.map((d) => d.toISOString())).toEqual([
      "2026-09-30T23:00:00.000Z", // 1 Oct, still on BST
      "2026-11-01T00:00:00.000Z",
      "2026-12-01T00:00:00.000Z",
      "2027-01-01T00:00:00.000Z",
    ])
  })

  it("sums rows into buckets and ignores the rest", () => {
    const edges = weekStarts(NOW, TZ, 3)
    const rows = [
      { at: "2026-12-01T10:00:00Z", v: 5 },
      { at: "2026-12-14T00:00:00Z", v: 2 },
      { at: "2026-12-20T09:00:00Z", v: 3 },
      { at: "2026-11-01T00:00:00Z", v: 99 },
      { at: null, v: 99 },
    ]
    expect(bucket(rows, edges, (r) => r.at)).toEqual([1, 0, 2])
    expect(bucket(rows, edges, (r) => r.at, (r) => r.v)).toEqual([5, 0, 5])
  })

  it("counts a running total, including anyone who started earlier", () => {
    const edges = weekStarts(NOW, TZ, 3)
    expect(cumulative(["2025-01-01", "2026-12-08", null, "2026-12-19"], edges)).toEqual([1, 2, 3])
  })

  it("says which way a series is heading", () => {
    expect(trend([1, 2, 3]).direction).toBe("up")
    expect(trend([3, 2]).direction).toBe("down")
    expect(trend([4]).direction).toBe("flat")
    // A month under way is judged against the same point last month, not the whole month.
    expect(trend([100, 40], { current: 40, previous: 30 }).direction).toBe("up")
  })
})
