import type { Exercise, Measure, Muscle, PlanDay, PlanExercise, PlanSet } from "./types"

export const uid = () => Math.random().toString(36).slice(2, 10)

export const blankSet = (measure: Measure): PlanSet => ({
  kind: "working",
  reps: measure === "duration" || measure === "distance_duration" || measure === "weight_duration" ? "" : "8-10",
  weight: "",
  rpe: "",
  time: measure === "duration" || measure === "weight_duration" ? "45s" : measure === "distance_duration" ? "10 min" : "",
})

export const newPlanExercise = (ex: Exercise): PlanExercise => ({
  key: uid(),
  exerciseId: ex.id,
  sets: [blankSet(ex.measure), blankSet(ex.measure), blankSet(ex.measure)],
  restSeconds: ex.muscle === "cardio" ? null : ["barbell", "machine"].includes(ex.equipment) && ex.secondary.length >= 2 ? 120 : 90,
  notes: "",
  superset: null,
})

export const usesWeight = (m: Measure) => m === "weight_reps" || m === "weight_duration" || m === "bodyweight_reps"
export const usesReps = (m: Measure) => m === "weight_reps" || m === "reps_only" || m === "bodyweight_reps"
export const usesTime = (m: Measure) => m === "duration" || m === "distance_duration" || m === "weight_duration"

/** "3 × 8–10 · 60 kg" style summary of an exercise's working sets, as a client would read it. */
export function summariseSets(sets: PlanSet[], measure: Measure) {
  const working = sets.filter((s) => s.kind === "working" || s.kind === "failure")
  const warmups = sets.filter((s) => s.kind === "warmup").length
  const drops = sets.filter((s) => s.kind === "drop").length
  if (!working.length) return warmups ? `${warmups} warm-up set${warmups === 1 ? "" : "s"}` : "No sets"
  const pretty = (v: string) => v.replace(/-/g, "–")
  const same = (f: keyof PlanSet) => working.every((s) => s[f] === working[0][f])
  const target = usesReps(measure) ? working[0].reps : working[0].time
  const head = same(usesReps(measure) ? "reps" : "time") && target ? `${working.length} × ${pretty(target)}` : `${working.length} sets`
  const extra = [
    usesWeight(measure) && same("weight") && working[0].weight ? `${working[0].weight} kg` : null,
    same("rpe") && working[0].rpe ? `RPE ${working[0].rpe}` : null,
    drops ? `+${drops} drop set${drops === 1 ? "" : "s"}` : null,
    warmups ? `+${warmups} warm-up` : null,
  ].filter(Boolean)
  return [head, ...extra].join(" · ")
}

/** A rough session length: about 40 seconds a set plus the rest after it. */
export function estimateMinutes(day: PlanDay, byId: Map<string, Exercise>) {
  let seconds = 0
  day.exercises.forEach((pe, i) => {
    const ex = byId.get(pe.exerciseId)
    if (!ex) return
    const next = day.exercises[i + 1]
    const inSuperset = pe.superset && next?.superset === pe.superset
    for (const s of pe.sets) {
      seconds += ex.measure === "distance_duration" ? parseMinutes(s.time) * 60 || 300 : 40
      seconds += inSuperset ? 15 : (pe.restSeconds ?? 30)
    }
  })
  return Math.max(5, Math.round(seconds / 300) * 5)
}

const parseMinutes = (t: string) => {
  const m = t.match(/(\d+)\s*min/)
  return m ? Number(m[1]) : 0
}

/** Working sets per muscle, counting a secondary muscle as half a set. */
export function muscleVolume(day: PlanDay, byId: Map<string, Exercise>) {
  const vol = new Map<Muscle, number>()
  for (const pe of day.exercises) {
    const ex = byId.get(pe.exerciseId)
    if (!ex) continue
    const n = pe.sets.filter((s) => s.kind !== "warmup").length
    vol.set(ex.muscle, (vol.get(ex.muscle) ?? 0) + n)
    for (const m of ex.secondary) vol.set(m, (vol.get(m) ?? 0) + n / 2)
  }
  return [...vol.entries()].sort((a, b) => b[1] - a[1])
}

export const REST_OPTIONS = [null, 30, 45, 60, 90, 120, 150, 180, 240, 300]
export const restLabel = (s: number | null) => (s === null ? "No rest" : s <= 90 ? `${s}s` : s % 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s / 60} min`)

/** Supersets are lettered A, B, C… in the order they appear in the day. */
export function supersetLetters(day: PlanDay) {
  const letters = new Map<string, string>()
  for (const pe of day.exercises) {
    if (pe.superset && !letters.has(pe.superset)) letters.set(pe.superset, String.fromCharCode(65 + letters.size))
  }
  return letters
}
