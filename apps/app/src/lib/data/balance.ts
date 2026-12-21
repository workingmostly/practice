import "server-only"
import { toPlanDays, type SavedDay } from "@/lib/exercises/convert"
import { dayBalance, type DayBalance } from "@/lib/exercises/balance"
import { EXERCISES } from "@/lib/exercises/library"
import { starterSaved } from "@/lib/starter-programs"
import { PRACTICE_TEMPLATES } from "@/lib/practice-templates"

/** Each day's balance of push, pull, legs and so on, counted in working sets. */
export function programBalance(saved: SavedDay[]): DayBalance[] {
  const { days, customs } = toPlanDays(saved, EXERCISES)
  const byId = new Map([...EXERCISES, ...customs].map((e) => [e.id, e]))
  return days.map((d) => dayBalance(d.name, d.exercises.flatMap((pe) => {
    const exercise = byId.get(pe.exerciseId)
    return exercise ? [{ exercise, sets: pe.sets.filter((s) => s.kind !== "warmup").length }] : []
  })))
}

/** The same for every Practice template, worked out exactly as for the program a template becomes. */
export function templateBalances(): Record<string, DayBalance[]> {
  return Object.fromEntries(PRACTICE_TEMPLATES.map((t) => [t.key, programBalance(starterSaved(t.key))]))
}
