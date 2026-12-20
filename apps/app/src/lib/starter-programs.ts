/**
 * Practice's own templates: well-known plans (push / pull / legs and the like) a coach can start a
 * new plan from, alongside their own templates. Each is just a starting point: the plan copies its
 * days and exercises, and from then on it's the coach's own. Loads are left for the coach to set per client.
 *
 * Each exercise is [name, sets, reps, rest, notes?].
 */
import { toPlanDays, toSavePayload, type SavedDay } from "@/lib/exercises/convert"
import { EXERCISES } from "@/lib/exercises/library"

type Row = [name: string, sets: number, reps: string, rest: string, notes?: string]
type Day = { name: string; exercises: Row[] }

const STARTER_PROGRAMS: Record<string, Day[]> = {
  full_body: [
    {
      name: "Full body A",
      exercises: [
        ["Back squat", 3, "6–8", "2–3 min"],
        ["Bench press", 3, "6–8", "2–3 min"],
        ["Chest-supported row", 3, "8–10", "2 min"],
        ["Romanian deadlift", 3, "8–10", "2 min"],
        ["Plank", 3, "30–45 s", "60 s"],
      ],
    },
    {
      name: "Full body B",
      exercises: [
        ["Trap bar deadlift", 3, "5–6", "2–3 min"],
        ["Overhead press", 3, "6–8", "2 min"],
        ["Lat pulldown", 3, "8–10", "90 s"],
        ["Walking lunge", 3, "10 each leg", "90 s"],
        ["Farmer's carry", 3, "30 m", "90 s"],
      ],
    },
  ],
  upper_lower: [
    {
      name: "Upper",
      exercises: [
        ["Bench press", 4, "6–8", "2–3 min"],
        ["Barbell row", 4, "6–8", "2 min"],
        ["Seated dumbbell shoulder press", 3, "8–10", "90 s"],
        ["Lat pulldown", 3, "10–12", "90 s"],
        ["Dumbbell curl", 2, "10–12", "60 s"],
        ["Triceps pushdown", 2, "10–12", "60 s"],
      ],
    },
    {
      name: "Lower",
      exercises: [
        ["Back squat", 4, "5–6", "2–3 min"],
        ["Romanian deadlift", 3, "8–10", "2 min"],
        ["Bulgarian split squat", 3, "8–10 each leg", "90 s"],
        ["Lying leg curl", 3, "10–12", "60 s"],
        ["Standing calf raise", 3, "10–15", "60 s"],
      ],
    },
  ],
  push_pull_legs: [
    {
      name: "Push",
      exercises: [
        ["Bench press", 4, "6–8", "2–3 min"],
        ["Seated dumbbell shoulder press", 3, "8–10", "90 s"],
        ["Incline dumbbell press", 3, "8–12", "90 s"],
        ["Cable lateral raise", 3, "12–15", "60 s"],
        ["Overhead Cable Triceps Extension", 3, "10–12", "60 s"],
      ],
    },
    {
      name: "Pull",
      exercises: [
        ["Pull-up", 4, "6–10", "2 min", "Assisted or weighted as needed"],
        ["Barbell row", 3, "8–10", "2 min"],
        ["Seated cable row", 3, "10–12", "90 s"],
        ["Face pull", 3, "12–15", "60 s"],
        ["Hammer curl", 3, "10–12", "60 s"],
      ],
    },
    {
      name: "Legs",
      exercises: [
        ["Back squat", 4, "6–8", "2–3 min"],
        ["Romanian deadlift", 3, "8–10", "2 min"],
        ["Leg press", 3, "10–12", "90 s"],
        ["Lying leg curl", 3, "10–12", "60 s"],
        ["Standing calf raise", 4, "10–15", "60 s"],
      ],
    },
  ],
  body_part: [
    {
      name: "Chest and back",
      exercises: [
        ["Bench press", 4, "6–8", "2–3 min"],
        ["Pull-up", 4, "6–10", "2 min", "Assisted or weighted as needed"],
        ["Incline dumbbell press", 3, "8–12", "90 s"],
        ["Seated cable row", 3, "10–12", "90 s"],
        ["Cable Crossover", 3, "12–15", "60 s"],
      ],
    },
    {
      name: "Legs",
      exercises: [
        ["Back squat", 4, "6–8", "2–3 min"],
        ["Romanian deadlift", 3, "8–10", "2 min"],
        ["Walking lunge", 3, "10 each leg", "90 s"],
        ["Leg extension", 3, "12–15", "60 s"],
        ["Standing calf raise", 4, "10–15", "60 s"],
      ],
    },
    {
      name: "Shoulders and arms",
      exercises: [
        ["Overhead press", 4, "6–8", "2 min"],
        ["Lateral Raise", 3, "12–15", "60 s"],
        ["Reverse Dumbbell Fly", 3, "12–15", "60 s"],
        ["EZ-bar curl", 3, "8–12", "60 s"],
        ["Close-grip bench press", 3, "8–10", "90 s"],
      ],
    },
  ],
  hybrid: [
    {
      name: "Strength",
      exercises: [
        ["Back squat", 4, "5", "2–3 min"],
        ["Bench press", 4, "5", "2–3 min"],
        ["Romanian deadlift", 3, "8", "2 min"],
        ["Pull-up", 3, "6–10", "2 min", "Assisted or weighted as needed"],
      ],
    },
    {
      name: "Conditioning",
      exercises: [
        ["Rowing Machine", 8, "250 m", "90 s", "Hard effort, easy recovery"],
        ["Kettlebell swing", 4, "15", "60 s"],
        ["Sled push", 4, "20 m", "90 s"],
        ["Farmer's carry", 3, "40 m", "60 s"],
      ],
    },
  ],
  running: [
    {
      name: "Easy run",
      exercises: [["Easy run", 1, "30–40 min", "", "Conversational pace"]],
    },
    {
      name: "Intervals",
      exercises: [
        ["Warm-up jog", 1, "10 min", "", "Easy, then a few strides"],
        ["Hard intervals", 6, "3 min", "2 min easy jog", "Around 5 km pace"],
        ["Cool-down jog", 1, "10 min", ""],
      ],
    },
    {
      name: "Long run",
      exercises: [["Long run", 1, "60–90 min", "", "Easy pace; build by about 10 minutes a week"]],
    },
  ],
  custom: [{ name: "Day 1", exercises: [] }],
}

/** A starting point as saved days, before plans were set by set: names, sets, reps and rest. */
/** Practice's templates, in the order they're offered, with the name a plan started from one gets. */
export const PRACTICE_TEMPLATES = [
  { key: "push_pull_legs", name: "Push / pull / legs" },
  { key: "upper_lower", name: "Upper / lower" },
  { key: "full_body", name: "Full body" },
  { key: "body_part", name: "Body part" },
  { key: "hybrid", name: "Hybrid" },
  { key: "running", name: "Running" },
].map((t) => ({ ...t, days: STARTER_PROGRAMS[t.key] }))

export const BLANK = "blank"
export const isStarter = (key: string) => key === BLANK || key in STARTER_PROGRAMS

export function starterSaved(key: string): SavedDay[] {
  return (STARTER_PROGRAMS[key] ?? STARTER_PROGRAMS.custom).map((d, position) => ({
    position,
    name: d.name,
    program_exercises: d.exercises.map(([name, sets, reps, rest, notes], i) => ({
      position: i, name, sets, reps, load: null, rest: rest || null, notes: notes ?? null,
      exercise_id: null, measure: null, set_list: null, rest_seconds: null, superset: null,
    })),
  }))
}

/**
 * The days to save for a new plan started from one of Practice's templates (or blank), set by set, with each exercise matched to
 * the library where it's there (so it reaches Strong and Hevy) and kept by name where it isn't.
 */
export function starterDays(key: string) {
  const { days, customs } = toPlanDays(starterSaved(key), EXERCISES)
  return toSavePayload(days, new Map([...EXERCISES, ...customs].map((e) => [e.id, e])))
}
