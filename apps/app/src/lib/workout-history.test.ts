import { describe, expect, it } from "vitest"
import { toPastWorkout } from "./workout-history"

const row = (entries: unknown) => ({ id: "1", day_name: "Upper A", started_at: "2026-12-24T09:00:00Z", finished_at: "2026-12-24T09:45:10Z", logged_by: "client", entries })
const set = (o: object) => ({ kind: "normal", reps: "", weight: "", time: "", done: true, ...o })

describe("workouts a client has logged", () => {
  it("says what they did, and leaves out sets they didn't", () => {
    const w = toPastWorkout(row([
      { name: "Bench Press", measure: "weight_reps", sets: [set({ weight: "60", reps: "8" }), set({ weight: "62.5", reps: "6" }), set({ weight: "70", reps: "5", done: false })] },
      { name: "Plank", measure: "duration", sets: [set({ time: "1:00" })] },
      { name: "Pull-up", measure: "bodyweight_reps", sets: [set({ reps: "9" })] },
      { name: "Row", measure: "weight_reps", sets: [set({ done: false })] },
    ]))
    expect(w).toMatchObject({ minutes: 45, sets: 4, volume: 855, byClient: true })
    expect(w.exercises.map((e) => e.did)).toEqual(["60×8, 62.5×6", "1:00", "9", null])
  })
  it("copes with anything a public link could send", () => {
    for (const bad of [null, "x", {}, [null, 3, "a", []], [{ name: { a: 1 }, sets: "no" }], [{ measure: "nope", sets: [null, { done: true, reps: {}, weight: [] }] }]]) {
      const w = toPastWorkout(row(bad))
      expect(Number.isFinite(w.volume)).toBe(true)
      for (const e of w.exercises) expect(typeof e.name).toBe("string")
    }
  })
})
