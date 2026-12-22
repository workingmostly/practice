import { describe, expect, it } from "vitest"
import { eventWhen } from "@/lib/format"

const tz = "Europe/London"
const when = (startsAt: string, endsAt: string, allDay = false) => eventWhen({ startsAt, endsAt, allDay }, tz)

describe("eventWhen", () => {
  it("gives the day, times and length", () => {
    expect(when("2026-12-23T11:30:00Z", "2026-12-23T12:30:00Z")).toEqual({ day: "Wednesday 23 December", time: "11:30 – 12:30 · 1h" })
    expect(when("2026-07-01T08:00:00Z", "2026-07-01T08:45:00Z")).toEqual({ day: "Wednesday 1 July", time: "09:00 – 09:45 · 45 min" })
    expect(when("2026-12-23T11:30:00Z", "2026-12-23T13:00:00Z").time).toBe("11:30 – 13:00 · 1h 30m")
  })
  it("keeps an event ending at midnight on its own day", () => {
    expect(when("2026-12-23T22:00:00Z", "2026-12-24T00:00:00Z")).toEqual({ day: "Wednesday 23 December", time: "22:00 – 00:00 · 2h" })
  })
  it("shows both ends of one that runs past midnight", () => {
    expect(when("2026-12-23T22:00:00Z", "2026-12-24T01:00:00Z")).toEqual({ day: "Wed 23 Dec, 22:00 –", time: "Thu 24 Dec, 01:00" })
  })
  it("handles all-day events, whose end is the midnight after", () => {
    expect(when("2026-12-21T00:00:00Z", "2026-12-22T00:00:00Z", true)).toEqual({ day: "Monday 21 December", time: "All day" })
    expect(when("2026-12-21T00:00:00Z", "2026-12-24T00:00:00Z", true)).toEqual({ day: "Mon 21 Dec – Wed 23 Dec", time: "All day" })
  })
})
