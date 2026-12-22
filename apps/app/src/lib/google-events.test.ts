import { describe, expect, it } from "vitest"
import { sideBySide } from "./calendar-layout"
import { fromGoogle, toGoogle, type PushRow } from "./google-events"

const row: PushRow = {
  id: "aaaaaaaa-1111-4111-8111-111111111111", title: "Session: Sam", starts_at: "2027-01-05T09:00:00+00:00", ends_at: "2027-01-05T10:00:00+00:00",
  all_day: false, location: null, meet_url: null, google_meet: "none", updated_at: "2026-12-21T10:00:00+00:00",
}

describe("to Google", () => {
  it("sends times, and leaves the conference alone unless asked", () => {
    const g = toGoogle(row, "Europe/London")
    expect(g).toMatchObject({ summary: "Session: Sam", location: "", start: { dateTime: row.starts_at, date: null }, status: "confirmed" })
    expect(g).not.toHaveProperty("conferenceData")
  })
  it("asks for, and takes off, a Meet link", () => {
    expect(toGoogle({ ...row, google_meet: "create" }, "UTC")).toMatchObject({ conferenceData: { createRequest: { conferenceSolutionKey: { type: "hangoutsMeet" } } } })
    expect(toGoogle({ ...row, google_meet: "remove" }, "UTC")).toMatchObject({ conferenceData: null })
  })
  it("puts another video link in the location, but not Google's own", () => {
    expect(toGoogle({ ...row, meet_url: "https://zoom.us/j/1" }, "UTC").location).toBe("https://zoom.us/j/1")
    expect(toGoogle({ ...row, meet_url: "https://meet.google.com/abc", google_meet: "linked" }, "UTC").location).toBe("")
  })
})

describe("from Google", () => {
  it("all-day events keep their dates there and back, across a clock change", () => {
    const e = fromGoogle({ id: "x", start: { date: "2027-03-27" }, end: { date: "2027-03-29" } }, "Europe/London")!
    expect(e).toMatchObject({ all_day: true, starts_at: "2027-03-27T00:00:00.000Z", ends_at: "2027-03-28T23:00:00.000Z", title: "(No title)" })
    expect(toGoogle({ ...row, all_day: true, starts_at: e.starts_at!, ends_at: e.ends_at! }, "Europe/London")).toMatchObject({ start: { date: "2027-03-27" }, end: { date: "2027-03-29" } })
  })
  it("treats declined as gone, and skips birthdays and working locations", () => {
    const t = { start: { dateTime: row.starts_at }, end: { dateTime: row.ends_at } }
    expect(fromGoogle({ id: "x", ...t, attendees: [{ self: true, responseStatus: "declined" }] }, "UTC")).toMatchObject({ cancelled: true })
    expect(fromGoogle({ id: "x", ...t, eventType: "workingLocation" }, "UTC")).toBeNull()
    expect(fromGoogle({ id: "x", ...t, location: "https://us02web.zoom.us/j/1" }, "UTC")).toMatchObject({ location: null, video_link: "https://us02web.zoom.us/j/1" })
    expect(fromGoogle({ id: "x", ...t, location: "https://maps.app.goo.gl/1" }, "UTC")).toMatchObject({ location: "https://maps.app.goo.gl/1", video_link: null })
  })
})

it("shares width only between events that overlap", () => {
  const r = sideBySide([{ startMin: 540, endMin: 600 }, { startMin: 570, endMin: 630 }, { startMin: 600, endMin: 660 }, { startMin: 700, endMin: 760 }])
  expect(r.map((x) => [x.column, x.columns])).toEqual([[0, 2], [1, 2], [0, 2], [0, 1]])
})
