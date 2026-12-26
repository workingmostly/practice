import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/data/plan", () => ({ getPlan: vi.fn() }))
vi.mock("@/lib/dal", () => ({ getUser: vi.fn(), hasAccess: vi.fn(), getScope: vi.fn() }))
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }))

import { toPlayerDays, latestByDay } from "@/lib/data/workouts"
import { hex, phoneFigure, phoneMotion } from "@/lib/phone-figure"
import { lastTime, toPhoneDay } from "@/lib/phone-plans"
import { PLAN_TEMPLATES } from "@/lib/plan-templates"
import { starterSaved } from "@/lib/starter-programs"

describe("plans on the iPhone", () => {
  it("send every template's days, ready to play", () => {
    for (const t of PLAN_TEMPLATES) for (const d of toPlayerDays(starterSaved(t.key)).map(toPhoneDay)) {
      expect(d.name).toBeTruthy()
      if (d.session) {
        expect(d.session.steps.length).toBeGreaterThan(0)
        for (const s of d.session.steps) expect(s.amount).not.toBe("–")
      } else {
        expect(d.exercises.length).toBeGreaterThan(0)
        // Every set has something to fill in.
        for (const x of d.exercises) { expect(x.sets.length).toBeGreaterThan(0); expect(x.reps || x.time).toBe(true) }
      }
    }
  })

  it("only send colours and numbers the app can draw", () => {
    const seen = new Set<string>()
    for (const t of PLAN_TEMPLATES) for (const d of toPlayerDays(starterSaved(t.key))) for (const { exercise } of d.exercises) {
      if (seen.has(exercise.id)) continue
      seen.add(exercise.id)
      const { frames } = phoneMotion(exercise)
      for (const f of [phoneFigure(exercise), ...frames].filter((x) => x !== null)) {
        expect(f.bg).toMatch(/^[0-9A-F]{6}$/)
        for (const s of f.shapes) {
          expect(s.n.every(Number.isFinite)).toBe(true)
          for (const c of [s.fill, s.stroke]) if (c !== undefined && c !== "none") expect(c).toMatch(/^[0-9A-Fa-f]{6}$/)
        }
      }
      // The app moves each shape to where it is in the next frame, so they have to line up.
      for (const f of frames) expect(f.shapes.map((s) => s.t)).toEqual(frames[0].shapes.map((s) => s.t))
    }
    expect(seen.size).toBeGreaterThan(20)
  })

  it("turn the web's colours into the phone's", () => {
    expect([hex("oklch(1 0 0)"), hex("oklch(0 0 0)"), hex("oklch(0.628 0.2577 29.23)"), hex("#abc123")]).toEqual(["FFFFFF", "000000", "FF0000", "abc123"])
  })

  it("know what's next, and what was done last time", () => {
    const set = { kind: "working", reps: "8", weight: "60", time: "", done: true }
    const logs = [
      { day_position: 1, finished_at: "2026-12-20T10:00:00Z", entries: [{ name: "Row", sets: [set, { reps: null }] }, null, { name: "Broken" }] },
      { day_position: 0, finished_at: "2026-12-18T10:00:00Z", entries: [] },
      { day_position: 9, finished_at: "2026-12-24T10:00:00Z", entries: [] },
    ]
    const days = [{ position: 0 }, { position: 1 }, { position: 2 }]
    const res = lastTime(logs, days, latestByDay(logs))
    expect(res.next).toBe(2)
    expect(res.last.find((d) => d.day === 1)?.exercises).toEqual([{ name: "Row", sets: [{ reps: "8", weight: "60", time: "", done: true }, { reps: "", weight: "", time: "", done: false }] }])
    expect(lastTime([], days, {})).toEqual({ next: 0, last: [] })
    expect(lastTime([], [{ position: 0 }], {}).next).toBeNull()
  })
})
