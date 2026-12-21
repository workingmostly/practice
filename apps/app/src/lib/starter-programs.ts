/** Turns Practice's templates (lib/practice-templates) into a new program's saved days. */
import { toPlanDays, toSavePayload, type SavedDay } from "@/lib/exercises/convert"
import { EXERCISES } from "@/lib/exercises/library"
import { practiceTemplate, type TemplateDay } from "@/lib/practice-templates"

export const BLANK = "blank"
const BLANK_DAYS: TemplateDay[] = [{ name: "Day 1", exercises: [] }]
export const isStarter = (key: string) => key === BLANK || Boolean(practiceTemplate(key))

export function starterSaved(key: string): SavedDay[] {
  return (practiceTemplate(key)?.days ?? BLANK_DAYS).map((d, position) => ({
    position,
    name: d.name,
    program_exercises: d.exercises.map(([name, sets, reps, rest, notes], i) => ({
      position: i, name, sets, reps, load: null, rest: rest || null, notes: notes ?? null,
      exercise_id: null, measure: null, set_list: null, rest_seconds: null, superset: null,
    })),
  }))
}

/**
 * The days to save for a new program started from one of Practice's templates (or blank), set by set, with each exercise
 * matched to the library where it's there (so it reaches Strong and Hevy) and kept by name where it isn't.
 */
export function starterDays(key: string) {
  const { days, customs } = toPlanDays(starterSaved(key), EXERCISES)
  return toSavePayload(days, new Map([...EXERCISES, ...customs].map((e) => [e.id, e])))
}
