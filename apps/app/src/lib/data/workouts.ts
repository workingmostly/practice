import "server-only"
import { toPlanDays, type SavedDay } from "@/lib/exercises/convert"
import { guideFor } from "@/lib/exercises/guides"
import { EXERCISES } from "@/lib/exercises/library"
import { currentStrongLink } from "@/lib/strong"
import type { LogEntry, PlayerDay } from "@/lib/workout-types"

/** Saved program days, ready for the player: every exercise resolved from the library (or kept as the coach's own). */
export function toPlayerDays(saved: SavedDay[]): PlayerDay[] {
  const { days, customs } = toPlanDays(saved, EXERCISES)
  const byId = new Map([...EXERCISES, ...customs].map((e) => [e.id, e]))
  return days.map((d, position) => ({
    position,
    name: d.name || `Day ${position + 1}`,
    strongUrl: currentStrongLink(d),
    session: d.session ?? null,
    exercises: d.exercises.flatMap((pe) => {
      const exercise = byId.get(pe.exerciseId)
      return exercise ? [{ key: pe.key, exercise, sets: pe.sets, restSeconds: pe.restSeconds, notes: pe.notes, superset: pe.superset, guide: guideFor(exercise) }] : []
    }),
  }))
}

/** The latest workout logged for each day of a program, keyed by day position. */
export function latestByDay(logs: { day_position: number | null; entries: unknown }[]): Record<number, LogEntry[]> {
  const out: Record<number, LogEntry[]> = {}
  for (const l of logs) {
    if (l.day_position === null || out[l.day_position]) continue
    if (Array.isArray(l.entries)) out[l.day_position] = l.entries as LogEntry[]
  }
  return out
}
