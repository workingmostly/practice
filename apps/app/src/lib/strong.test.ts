import { describe, expect, it } from "vitest"
import { toPlanDays, toSavePayload, type SavedDay } from "@/lib/exercises/convert"
import { EXERCISES } from "@/lib/exercises/library"
import type { PlanDay } from "@/lib/exercises/types"
import { currentStrongLink, dayPrint, strongLink } from "./strong"

const set = { kind: "working" as const, reps: "8", weight: "60", rpe: "", time: "" }
const day = (over: Partial<PlanDay> = {}): PlanDay => ({
  key: "a", name: "Upper", exercises: [
    { key: "x", exerciseId: EXERCISES[0].id, sets: [set, set], restSeconds: 90, notes: "Slow down", superset: "s1" },
    { key: "y", exerciseId: EXERCISES[1].id, sets: [set], restSeconds: null, notes: "", superset: "s1" },
  ], ...over,
})

describe("strongLink", () => {
  it("finds the link in whatever was pasted", () => {
    expect(strongLink("https://link.strong.app/abc123")).toBe("https://link.strong.app/abc123")
    expect(strongLink("Check out my workout Upper A\nhttps://strong.app.link/AbC?x=1 sent from Strong")).toBe("https://strong.app.link/AbC?x=1")
    expect(strongLink("strongapp.io/t/1")).toBe("https://strongapp.io/t/1")
  })
  it("turns down anything else", () => {
    for (const t of ["", "Upper A", "https://example.com/strong/1", "https://verystrong.com/1", "https://strong.app", "https://strong.app@evil.com/x", "https://strong.app:8080/x"]) {
      expect(strongLink(t), t).toBeNull()
    }
  })
})

describe("dayPrint", () => {
  it("ignores the name, keys and superset ids, and notices everything else", () => {
    const d = day(), was = dayPrint(d)
    expect(dayPrint({ ...d, exercises: d.exercises.map((e, i) => ({ ...e, key: `k${i}`, superset: "other" })) })).toBe(was)
    const change = (fn: (d: PlanDay) => void) => { const c = structuredClone(d); fn(c); return dayPrint(c) }
    const seen = [
      change((c) => { c.exercises[0].sets[1].reps = "10" }), change((c) => { c.exercises[0].restSeconds = 60 }), change((c) => { c.exercises[0].notes = "" }),
      change((c) => { c.exercises.reverse() }), change((c) => { c.exercises[1].superset = null }), change((c) => { c.exercises[0].sets.pop() }),
    ]
    expect(new Set([was, ...seen]).size).toBe(7)
  })
  it("survives being saved and loaded, and the link goes when the day changes", () => {
    const d = day()
    d.strong = { url: "https://link.strong.app/abc", print: dayPrint(d) }
    const [saved] = toSavePayload([d], new Map(EXERCISES.map((e) => [e.id, e])))
    const back: SavedDay = { position: 0, name: saved.name, strong_url: saved.strong_url, strong_for: saved.strong_for, program_exercises: saved.exercises.map((e, position) => ({ ...e, position, sets: Number(e.sets) })) }
    const [loaded] = toPlanDays([back], EXERCISES).days
    expect(currentStrongLink(loaded)).toBe("https://link.strong.app/abc")
    loaded.exercises[0].sets[0].weight = "62.5"
    expect(currentStrongLink(loaded)).toBeNull()
  })
})
