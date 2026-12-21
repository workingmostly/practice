import { describe, expect, it } from "vitest"
import { parseRest, toPlanDays, toSavePayload, type SavedDay } from "@/lib/exercises/convert"
import { EXERCISES } from "@/lib/exercises/library"
import { drawFigure, poseByName, poseFor } from "@/lib/exercises/figure"
import { searchExercises } from "@/lib/exercises/search"
import { PRACTICE_TEMPLATES } from "@/lib/practice-templates"
import { starterDays, starterSaved } from "@/lib/starter-programs"

const legacy: SavedDay[] = [{
  position: 0, name: "Upper",
  program_exercises: [
    { position: 0, name: "Bench press", sets: 3, reps: "6–8", load: "80 kg", rest: "2–3 min", notes: "Pause", exercise_id: null, measure: null, set_list: null, rest_seconds: null, superset: null },
    { position: 1, name: "Sandbag shoulder walk", sets: 4, reps: "20 m", load: null, rest: "90 s", notes: null, exercise_id: null, measure: null, set_list: null, rest_seconds: null, superset: null },
  ],
}]

describe("plans saved before sets", () => {
  it("are matched to the library and rebuilt set by set", () => {
    const { days, customs } = toPlanDays(legacy, EXERCISES)
    const [bench, sled] = days[0].exercises
    expect(bench.exerciseId).toBe("bench-press-barbell")
    expect(bench.sets).toHaveLength(3)
    expect(bench.sets[0]).toEqual({ kind: "working", reps: "6-8", weight: "80", rpe: "", time: "" })
    expect(bench.restSeconds).toBe(120)
    expect(bench.notes).toBe("Pause")
    // Not in the library: kept by name as the coach's own exercise, measured by distance.
    expect(customs.map((c) => [c.name, c.measure])).toEqual([["Sandbag shoulder walk", "distance_duration"]])
    expect(sled.sets[0].time).toBe("20 m")
  })

  it("save back with the library id and every set, plus the old summary", () => {
    const { days, customs } = toPlanDays(legacy, EXERCISES)
    const [bench, sled] = toSavePayload(days, new Map([...EXERCISES, ...customs].map((e) => [e.id, e])))[0].exercises
    expect(bench).toMatchObject({ name: "Bench Press", exercise_id: "bench-press-barbell", sets: "3", reps: "6-8", load: "80 kg", rest: "2 min", rest_seconds: 120 })
    expect(bench.set_list).toHaveLength(3)
    expect(sled).toMatchObject({ name: "Sandbag shoulder walk", exercise_id: null, measure: "distance_duration", reps: "20 m" })
  })
})

describe("starting points", () => {
  it("use library exercises for everything but runs", () => {
    const unmatched = PRACTICE_TEMPLATES.flatMap((t) => toPlanDays(starterSaved(t.key), EXERCISES).customs.map((c) => c.name))
    expect([...new Set(unmatched)].sort()).toEqual(["Cool-down jog", "Easy run", "Hard intervals", "Long run", "Warm-up jog"])
    expect(starterDays("upper_lower")[0].exercises.every((e) => e.set_list.length > 0)).toBe(true)
  })
})

describe("rest", () => {
  it("reads minutes and seconds, taking the low end of a range", () => {
    expect([parseRest("2–3 min"), parseRest("90 s"), parseRest("60s"), parseRest(""), parseRest("2 min easy jog")]).toEqual([120, 90, 60, null, 120])
  })
})

describe("exercise search", () => {
  it("finds shorthand and puts everyday exercises first", () => {
    expect(searchExercises(EXERCISES, "rdl")[0].name).toBe("Romanian Deadlift")
    expect(searchExercises(EXERCISES, "bench")[0].apps.hevy).toBeTruthy()
    expect(searchExercises(EXERCISES, "", { muscle: "glutes", equipment: "barbell" }).every((e) => e.equipment === "barbell")).toBe(true)
  })

  it("has no duplicate ids", () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length)
  })
})

describe("exercise illustrations", () => {
  it("pick the movement from the name, then the muscle", () => {
    const pose = (name: string) => poseFor(EXERCISES.find((e) => e.name === name)!)
    expect(pose("Romanian Deadlift")).toBe("rdl")
    expect(pose("Lat Pulldown")).toBe("pulldown")
    expect(pose("Narrow Stance Leg Press")).toBe("legPress")
    expect(pose("Alternate Incline Dumbbell Curl")).toBe("curl")
    expect(pose("Hurdle Hops")).toBe("jump")
    expect(poseByName("Sandbag shoulder walk")).toBe("carry")
    expect(poseByName("Turkish get-up")).toBeNull()
  })

  it("draw every exercise inside the frame", () => {
    for (const e of EXERCISES) {
      for (const s of drawFigure(e).shapes) {
        const pts = s.t === "cap" || s.t === "line" ? [s.a, s.b] : [s.c]
        for (const [x, y] of pts) {
          expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true)
          expect(x).toBeGreaterThan(-2); expect(x).toBeLessThan(102)
          expect(y).toBeGreaterThan(-2); expect(y).toBeLessThan(102)
        }
      }
    }
  })
})
