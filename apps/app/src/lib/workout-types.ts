import type { DoneSession, Session } from "@/lib/conditioning"
import type { Exercise, ExerciseGuide, PlanSet } from "@/lib/exercises/types"

/**
 * A program's days as the workout player needs them: each exercise resolved from the library, so the
 * player (on the coach's screen or the client's phone) doesn't have to load the library itself.
 */
export type PlayerExercise = {
  key: string
  exercise: Exercise
  sets: PlanSet[]
  restSeconds: number | null
  notes: string
  superset: string | null
  /** How to do it, when we have it. */
  guide: ExerciseGuide | null
}
export type PlayerDay = {
  position: number
  name: string
  exercises: PlayerExercise[]
  /** A run, ride or swim, in place of exercises. */
  session: Session | null
  /** Adds the day to Strong, while what's there still matches. */
  strongUrl: string | null
}

/** One set as it was done. */
export type DoneSet = { kind: PlanSet["kind"]; reps: string; weight: string; time: string; done: boolean }
/** One exercise in a finished workout, as saved in workout_logs.entries. */
export type LogEntry = { exercise_id: string | null; name: string; measure: Exercise["measure"]; sets: DoneSet[]; /** A run, ride or swim, in place of sets. */ session?: DoneSession }

/** What a finished workout saves. */
export type WorkoutLog = { dayPosition: number; dayName: string; startedAt: string; entries: LogEntry[] }
