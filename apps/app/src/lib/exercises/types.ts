import type { Session } from "@/lib/conditioning"

/**
 * The exercise library and the shape of a training plan's days.
 * Equipment, muscles and how an exercise is measured follow Hevy's own categories (plus cable, which
 * Hevy files under machine), so a plan can be sent to Hevy without translating them.
 */

export const EQUIPMENT = {
  barbell: "Barbell", dumbbell: "Dumbbell", kettlebell: "Kettlebell", machine: "Machine", cable: "Cable",
  plate: "Plate", resistance_band: "Band", suspension: "Suspension", none: "Bodyweight", other: "Other",
} as const
export type Equipment = keyof typeof EQUIPMENT

export const MUSCLES = {
  chest: "Chest", lats: "Lats", upper_back: "Upper back", lower_back: "Lower back", shoulders: "Shoulders", traps: "Traps",
  biceps: "Biceps", triceps: "Triceps", forearms: "Forearms", abdominals: "Abs", quadriceps: "Quads", hamstrings: "Hamstrings",
  glutes: "Glutes", calves: "Calves", adductors: "Adductors", abductors: "Abductors", full_body: "Full body", cardio: "Cardio",
} as const
export type Muscle = keyof typeof MUSCLES

/** How a set is recorded: matches Hevy's exercise types. */
export type Measure = "weight_reps" | "reps_only" | "bodyweight_reps" | "duration" | "distance_duration" | "weight_duration"

export type Exercise = {
  id: string
  name: string
  equipment: Equipment
  muscle: Muscle
  secondary: Muscle[]
  measure: Measure
  /** The same exercise's name in each app, where we've matched it. Unmatched means "add it by hand". */
  apps: { strong?: string; hevy?: string }
  custom?: boolean
  /** From free-exercise-db: strength, stretching, plyometrics, cardio and so on. */
  category?: string | null
  level?: string | null
  /** The free-exercise-db entry a starter exercise stands in for, for its instructions. */
  sourceId?: string
}

export type SetKind = "warmup" | "working" | "drop" | "failure"
export type PlanSet = { kind: SetKind; reps: string; weight: string; rpe: string; time: string }
export type PlanExercise = {
  key: string
  exerciseId: string
  sets: PlanSet[]
  restSeconds: number | null
  notes: string
  /** Exercises sharing a group letter are done back to back as a superset. */
  superset: string | null
}
export type PlanDay = {
  key: string
  name: string
  exercises: PlanExercise[]
  /** Its link in Strong, and what the day held when it was added. See lib/strong.ts. */
  strong?: { url: string; print: string } | null
  /** A run, ride or swim, in place of exercises. */
  session?: Session | null
}

export const SET_KINDS: Record<SetKind, { label: string; short: string }> = {
  warmup: { label: "Warm-up", short: "W" },
  working: { label: "Working set", short: "" },
  drop: { label: "Drop set", short: "D" },
  failure: { label: "To failure", short: "F" },
}

/** How to do an exercise: a few short steps, and the one thing worth watching. See ./guides. */
export type ExerciseGuide = { steps: string[]; tip?: string }
