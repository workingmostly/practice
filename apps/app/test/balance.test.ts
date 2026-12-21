import { describe, expect, it } from "vitest"
import { dayBalance, type DayBalance } from "@/lib/exercises/balance"
import { toPlanDays } from "@/lib/exercises/convert"
import { EXERCISES } from "@/lib/exercises/library"
import { starterSaved } from "@/lib/starter-programs"

/** As lib/data/balance works it out, without its server-only guard. */
function balance(key: string): DayBalance[] {
  const { days, customs } = toPlanDays(starterSaved(key), EXERCISES)
  const byId = new Map([...EXERCISES, ...customs].map((e) => [e.id, e]))
  return days.map((d) => dayBalance(d.name, d.exercises.map((pe) => ({ exercise: byId.get(pe.exerciseId)!, sets: pe.sets.filter((s) => s.kind !== "warmup").length }))))
}
const top = (d: DayBalance) => d.parts.reduce((a, b) => (b.share > a.share ? b : a)).region

describe("a program's week at a glance", () => {
  it("shows push, pull and legs days for a push / pull / legs split", () => {
    expect(balance("push_pull_legs").map(top)).toEqual(["push", "pull", "legs"])
  })

  it("shows a runner's plan as cardio, though its runs aren't in the exercise library", () => {
    expect(balance("running").every((d) => top(d) === "cardio")).toBe(true)
  })

  it("adds each day up to the whole", () => {
    for (const d of balance("upper_lower")) expect(d.parts.reduce((n, p) => n + p.share, 0)).toBeCloseTo(1)
  })
})

describe("a coach's own exercises", () => {
  it("are left out of the balance rather than counted as full body", () => {
    const d = dayBalance("Day 1", [
      { exercise: { muscle: "chest", measure: "weight_reps" }, sets: 3 },
      { exercise: { muscle: "full_body", measure: "weight_reps", custom: true }, sets: 3 },
    ])
    expect(d.parts).toEqual([{ region: "push", share: 1 }])
  })
})
