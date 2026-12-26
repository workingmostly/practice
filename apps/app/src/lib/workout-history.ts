import { DoneSchema, doneText, type DoneSession } from "@/lib/conditioning"
import { usesReps } from "@/lib/exercises/plan"
import type { Measure } from "@/lib/exercises/types"

export type PastWorkout = {
  id: string; day: string; finishedAt: string; /** Rounded, or null when it's too short or long to mean anything. */ minutes: number | null
  byClient: boolean; sets: number; /** In kg. */ volume: number
  /** A conditioning session, as they described it. */ session: DoneSession | null
  exercises: { name: string; /** What they did, like "60×8, 60×7". Null when they skipped it. */ did: string | null }[]
}

type Saved = { id: string; day_name: string; started_at: string; finished_at: string; logged_by: string; entries: unknown }

const MEASURES: Measure[] = ["weight_reps", "reps_only", "bodyweight_reps", "duration", "distance_duration", "weight_duration"]
const text = (v: unknown, max: number) => (typeof v === "string" || typeof v === "number" ? String(v).trim().slice(0, max) : "")
const objects = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object") : [])

/** A saved workout, ready to read. Clients' phones write these through a public link, so nothing about their shape is trusted. */
export function toPastWorkout(w: Saved): PastWorkout {
  let sets = 0, volume = 0
  const session = DoneSchema.safeParse(objects(w.entries)[0]?.session).data ?? null
  const exercises = objects(w.entries).slice(0, 60).map((e) => {
    const measure = MEASURES.find((m) => m === e.measure) ?? "weight_reps"
    const done = objects(e.sets).slice(0, 40).filter((s) => s.done === true).map((s) => ({ reps: text(s.reps, 12), weight: text(s.weight, 12), time: text(s.time, 12) }))
    sets += done.length
    if (usesReps(measure)) for (const s of done) volume += (Number(s.weight) || 0) * (Number(s.reps) || 0)
    return {
      name: text(e.name, 120) || "Exercise",
      did: done.length ? done.map((s) => (usesReps(measure) ? `${s.weight ? `${s.weight}×` : ""}${s.reps || "?"}` : [s.weight && `${s.weight} kg`, s.time].filter(Boolean).join(" ") || "Done")).join(", ") : null,
    }
  })
  if (session) {
    return { id: w.id, day: w.day_name, finishedAt: w.finished_at, minutes: session.minutes, byClient: w.logged_by === "client", sets: 0, volume: 0, session, exercises: [{ name: text(objects(w.entries)[0].name, 120) || w.day_name, did: doneText(session) }] }
  }
  const minutes = Math.round((Date.parse(w.finished_at) - Date.parse(w.started_at)) / 60_000)
  return { id: w.id, day: w.day_name, finishedAt: w.finished_at, minutes: minutes >= 1 && minutes <= 300 ? minutes : null, byClient: w.logged_by === "client", sets, volume: Math.round(volume), session: null, exercises }
}
