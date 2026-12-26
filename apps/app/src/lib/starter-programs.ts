/** Turns Practice's templates (lib/practice-templates) into a new program's saved days. */
import { toPlanDays, toSavePayload, type SavedDay } from "@/lib/exercises/convert"
import { EXERCISES } from "@/lib/exercises/library"
import { blankSession } from "@/lib/conditioning"
import { planTemplate } from "@/lib/plan-templates"
import type { TemplateDay } from "@/lib/practice-templates"

export const BLANK = "blank"
/** For a coach who only does conditioning, a blank plan starts with a session rather than a workout. */
export const BLANK_SESSION = "blank_session"
const BLANK_DAYS = (key: string): TemplateDay[] => [{ name: "Day 1", exercises: [], ...(key === BLANK_SESSION ? { session: blankSession() } : {}) }]
export const isStarter = (key: string) => key === BLANK || Boolean(planTemplate(key))

export function starterSaved(key: string): SavedDay[] {
  return (planTemplate(key)?.days ?? BLANK_DAYS(key)).map((d, position) => ({
    position,
    name: d.name,
    session: d.session,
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
