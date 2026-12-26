import { toSession } from "@/lib/conditioning"
import { restLabel, usesReps, usesTime, usesWeight } from "./plan"
import type { Exercise, Measure, PlanDay, PlanSet, SetKind } from "./types"

/** A saved exercise row, as it comes from program_exercises. */
export type SavedExercise = {
  position: number; name: string; sets: number | null; reps: string | null; load: string | null; rest: string | null; notes: string | null
  exercise_id: string | null; measure: string | null; set_list: unknown; rest_seconds: number | null; superset: string | null
}
export type SavedDay = { position: number; name: string; strong_url?: string | null; strong_for?: string | null; /** A run, ride or swim, in place of exercises. */ session?: unknown; program_exercises: SavedExercise[] }

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim()
const MEASURES: Measure[] = ["weight_reps", "reps_only", "bodyweight_reps", "duration", "distance_duration", "weight_duration"]
const KINDS: SetKind[] = ["warmup", "working", "drop", "failure"]

/** An exercise that isn't in the library: kept by name, as the coach wrote it. */
export function customExercise(name: string, measure: Measure = "weight_reps"): Exercise {
  return { id: `custom:${norm(name).replace(/ /g, "-") || "unnamed"}`, name, equipment: "other", muscle: "full_body", secondary: [], measure, apps: {}, custom: true }
}

/** Guesses how an old free-text exercise was measured from what was written in reps. */
function guessMeasure(reps: string | null): Measure {
  if (!reps) return "weight_reps"
  if (/\b(km|mile|miles)\b|\d\s*m\b/i.test(reps)) return "distance_duration"
  if (/\b(min|mins|minutes|sec|secs|seconds)\b|\d\s*s\b/i.test(reps)) return "duration"
  return "weight_reps"
}

/** "2–3 min" → 120, "90 s" → 90. Takes the lower end of a range. */
export function parseRest(rest: string | null): number | null {
  if (!rest) return null
  const n = Number.parseFloat(rest.replace(",", "."))
  if (Number.isNaN(n)) return null
  return Math.min(900, Math.round(/min|m\b/i.test(rest) && !/\bs\b|sec/i.test(rest) ? n * 60 : n))
}

/**
 * Turns saved days into the builder's days. Exercises saved before plans went set by set are
 * rebuilt from their summary (sets, reps, load), and their names matched to the library.
 */
export function toPlanDays(saved: SavedDay[], library: Exercise[]) {
  const byId = new Map(library.map((e) => [e.id, e]))
  const byName = new Map<string, Exercise>()
  for (const e of library) if (!byName.has(norm(e.name))) byName.set(norm(e.name), e)
  const customs = new Map<string, Exercise>()

  // Keys are stable (not random) so this can run while the server renders the page.
  const days: PlanDay[] = [...saved].sort((a, b) => a.position - b.position).map((d, di) => ({
    key: `d${di}`,
    name: d.name,
    strong: d.strong_url && d.strong_for ? { url: d.strong_url, print: d.strong_for } : null,
    session: d.session ? toSession(d.session) : null,
    exercises: [...d.program_exercises].sort((a, b) => a.position - b.position).map((e, ei) => {
      let ex = (e.exercise_id && byId.get(e.exercise_id)) || (!e.exercise_id ? byName.get(norm(e.name)) : undefined)
      if (!ex) {
        const measure = MEASURES.includes(e.measure as Measure) ? (e.measure as Measure) : guessMeasure(e.reps)
        ex = customExercise(e.name, measure)
        customs.set(ex.id, ex)
      }
      const list = Array.isArray(e.set_list) ? (e.set_list as Partial<PlanSet>[]) : null
      const sets: PlanSet[] = list
        ? list.map((s) => ({
            kind: KINDS.includes(s.kind as SetKind) ? (s.kind as SetKind) : "working",
            reps: String(s.reps ?? ""), weight: String(s.weight ?? ""), rpe: String(s.rpe ?? ""), time: String(s.time ?? ""),
          }))
        : legacySets(e, ex.measure)
      return {
        key: `d${di}e${ei}`,
        exerciseId: ex.id,
        sets,
        restSeconds: e.set_list ? e.rest_seconds : parseRest(e.rest),
        notes: e.notes ?? "",
        superset: e.superset,
      }
    }),
  }))
  return { days, customs: [...customs.values()] }
}

function legacySets(e: SavedExercise, measure: Measure): PlanSet[] {
  const load = e.load ?? ""
  const weight = load.match(/^(\d+(?:\.\d+)?)\s*kg$/i)?.[1] ?? ""
  const rpe = load.match(/rpe\s*(\d+(?:\.\d+)?)/i)?.[1] ?? ""
  const reps = (e.reps ?? "").replace(/–/g, "-")
  const timed = usesTime(measure) && !usesReps(measure)
  const one: PlanSet = { kind: "working", reps: timed ? "" : reps, weight, rpe, time: timed ? reps : "" }
  return Array.from({ length: Math.max(1, Math.min(e.sets ?? 1, 20)) }, () => ({ ...one }))
}

/** What save_program_days takes: the full set list, plus the older summary columns filled in. */
export function toSavePayload(days: PlanDay[], exercises: Map<string, Exercise>) {
  return days.map((d) => ({
    name: d.name,
    strong_url: d.strong?.url ?? null,
    strong_for: d.strong?.print ?? null,
    session: d.session ?? null,
    exercises: d.session ? [] : d.exercises.flatMap((pe) => {
      const ex = exercises.get(pe.exerciseId)
      if (!ex) return []
      const working = pe.sets.filter((s) => s.kind !== "warmup")
      const first = working[0] ?? pe.sets[0]
      const load = first
        ? usesWeight(ex.measure) && first.weight ? `${first.weight} kg` : first.rpe ? `RPE ${first.rpe}` : ""
        : ""
      return [{
        name: ex.name,
        exercise_id: ex.custom ? null : ex.id,
        measure: ex.measure,
        set_list: pe.sets,
        sets: String(working.length || pe.sets.length),
        reps: first ? (usesReps(ex.measure) ? first.reps : first.time) : "",
        load,
        rest: pe.restSeconds === null ? "" : restLabel(pe.restSeconds),
        rest_seconds: pe.restSeconds,
        superset: pe.superset,
        notes: pe.notes,
      }]
    }),
  }))
}
