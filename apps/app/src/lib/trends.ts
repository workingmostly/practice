/** Small time series for the Home stat cards: weekly and monthly buckets in the coach's timezone. */
import { zonedMidnight, zonedParts } from "@/lib/format"

/** The starts of the last `n` weeks (Monday midnight), oldest first, plus next week's start to close the last one. */
export function weekStarts(now: Date, timeZone: string, n: number) {
  const p = zonedParts(now, timeZone)
  const monday = p.day - ((p.weekday + 6) % 7)
  return Array.from({ length: n + 1 }, (_, i) => zonedMidnight(p.year, p.month, monday - (n - 1 - i) * 7, timeZone))
}

/** The starts of the last `n` months, oldest first, plus next month's start to close the last one. */
export function monthStarts(now: Date, timeZone: string, n: number) {
  const p = zonedParts(now, timeZone)
  return Array.from({ length: n + 1 }, (_, i) => zonedMidnight(p.year, p.month - (n - 1 - i), 1, timeZone))
}

/**
 * Sum values into buckets. `edges` has one more entry than there are buckets: bucket i
 * holds [edges[i], edges[i + 1]). Rows outside every bucket are ignored.
 */
export function bucket<T>(rows: T[], edges: Date[], at: (row: T) => string | null, value: (row: T) => number = () => 1) {
  const out = new Array<number>(Math.max(edges.length - 1, 0)).fill(0)
  const ms = edges.map((d) => d.getTime())
  for (const row of rows) {
    const s = at(row)
    if (!s) continue
    const t = new Date(s).getTime()
    for (let i = 0; i < out.length; i++) {
      if (t >= ms[i] && t < ms[i + 1]) {
        out[i] += value(row)
        break
      }
    }
  }
  return out
}

/** A running total: how many had started by the end of each bucket. Anything before the first edge counts from the start. */
export function cumulative(dates: (string | null)[], edges: Date[]) {
  const ends = edges.slice(1).map((d) => d.getTime())
  const ts = dates.filter((d): d is string => Boolean(d)).map((d) => new Date(d).getTime())
  return ends.map((end) => ts.filter((t) => t < end).length)
}

export type Trend = { points: number[]; direction: "up" | "down" | "flat" }

/** Which way a series is heading, comparing the latest point with the one before (or with an explicit baseline). */
export function trend(points: number[], compare?: { current: number; previous: number }): Trend {
  const current = compare?.current ?? points.at(-1) ?? 0
  const previous = compare?.previous ?? points.at(-2) ?? current
  return { points, direction: current > previous ? "up" : current < previous ? "down" : "flat" }
}
