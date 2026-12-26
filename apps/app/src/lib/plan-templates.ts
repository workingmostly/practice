import { CONDITIONING_TEMPLATES, once, repeat, session, step } from "./conditioning-templates"
import { PRACTICE_TEMPLATES, type PracticeTemplate, type TemplateDay } from "./practice-templates"

/** What's in a plan, for filtering: workouts, runs and rides, or some of each. */
export type Mix = "strength" | "conditioning" | "both"
export const MIXES: { value: Mix; label: string }[] = [{ value: "strength", label: "Strength" }, { value: "conditioning", label: "Conditioning" }, { value: "both", label: "Both" }]
export function mixOf(days: { session?: unknown }[]): Mix {
  const n = days.filter((d) => d.session).length
  return !n ? "strength" : n === days.length ? "conditioning" : "both"
}

const lifts = (key: string, i: number): TemplateDay => PRACTICE_TEMPLATES.find((t) => t.key === key)!.days[i]
const runs = (key: string, i: number): TemplateDay => ({ ...CONDITIONING_TEMPLATES.find((t) => t.key === key)!.days[i], exercises: [] })

/** Weeks with some of each, built from the days of the others. */
const MIXED: PracticeTemplate[] = [
  {
    key: "m_strength_fitness", name: "Strength and fitness", level: "Beginner", perWeek: 4, equipment: "Gym", weeks: 8,
    summary: "Two full body workouts, an easy ride and some intervals. A good week for general health.",
    days: [
      lifts("beginner_full_body", 0),
      { name: "Easy ride", exercises: [], session: session("cycle", "", once("35 min", "easy")) },
      lifts("beginner_full_body", 1),
      { name: "Rowing intervals", exercises: [], session: session("row", "Keep it off the day before heavy legs.", once("5 min", "easy"), repeat(8, step("1 min", "hard"), step("1 min", "easy")), once("5 min", "easy")) },
    ],
  },
  {
    key: "m_run_lift", name: "Run and lift", level: "Intermediate", perWeek: 4, equipment: "Gym", weeks: 10,
    summary: "Two runs and two short strength sessions, for clients who want to do both well.",
    days: [lifts("runners_strength", 0), runs("c_faster_5k", 0), lifts("runners_strength", 1), runs("c_faster_5k", 2)],
  },
]

/** Every ready-made training plan: strength first, then some of each, then conditioning. */
export const PLAN_TEMPLATES: PracticeTemplate[] = [
  ...PRACTICE_TEMPLATES, ...MIXED,
  ...CONDITIONING_TEMPLATES.map((t) => ({ ...t, perWeek: t.days.length, days: t.days.map((d) => ({ ...d, exercises: [] })) })),
]
export const planTemplate = (key: string) => PLAN_TEMPLATES.find((t) => t.key === key)
