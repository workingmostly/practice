import { poseByName, poseFor } from "@/lib/exercises/figure"
import { MUSCLES, type Exercise, type Muscle } from "@/lib/exercises/types"
import { ExerciseFigure } from "./exercise-figure"
import { cn } from "@/lib/utils"

/** Muscle groups grouped into regions, each with a soft tint, so a day's balance is readable at a glance. */
const REGION: Record<Muscle, "push" | "pull" | "legs" | "core" | "other"> = {
  chest: "push", shoulders: "push", triceps: "push",
  lats: "pull", upper_back: "pull", lower_back: "pull", traps: "pull", biceps: "pull", forearms: "pull",
  quadriceps: "legs", hamstrings: "legs", glutes: "legs", calves: "legs", adductors: "legs", abductors: "legs",
  abdominals: "core", full_body: "other", cardio: "other",
}
const TINT = {
  push: "bg-[oklch(0.94_0.035_45)] text-[oklch(0.45_0.09_45)]",
  pull: "bg-[oklch(0.94_0.03_240)] text-[oklch(0.42_0.08_240)]",
  legs: "bg-[oklch(0.94_0.035_150)] text-[oklch(0.42_0.08_150)]",
  core: "bg-[oklch(0.94_0.03_300)] text-[oklch(0.44_0.08_300)]",
  other: "bg-muted text-muted-foreground",
}
export const muscleTint = (m: Muscle) => TINT[REGION[m]]

/**
 * The exercise's picture: an illustration of the movement. The coach's own exercises get one when
 * their name says what the movement is, and otherwise their initials on a tile tinted by muscle.
 */
export function ExerciseTile({ exercise, className }: { exercise: Exercise; className?: string }) {
  const pose = exercise.custom ? poseByName(exercise.name) : poseFor(exercise)
  if (pose) return <ExerciseFigure exercise={exercise} pose={pose} className={cn("size-10", className)} />
  const words = exercise.name.replace(/[^A-Za-z ]/g, " ").split(" ").filter((w) => w && !["and", "with"].includes(w.toLowerCase()))
  const initials = (words.length > 2 ? [words[0], words[words.length - 1]] : words).map((w) => w[0].toUpperCase()).join("").slice(0, 2)
  return (
    <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-xl text-xs font-semibold", muscleTint(exercise.muscle), className)}>
      {initials}
    </span>
  )
}

export function MuscleChip({ muscle, className }: { muscle: Muscle; className?: string }) {
  return <span className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-medium", muscleTint(muscle), className)}>{MUSCLES[muscle]}</span>
}

/** Small Strong and Hevy marks on exercises we've matched in those apps. */
export function AppMarks({ exercise, className }: { exercise: Exercise; className?: string }) {
  const marks = [
    exercise.apps.hevy ? { src: "/icons/hevy.png", label: `Hevy: ${exercise.apps.hevy}` } : null,
    exercise.apps.strong ? { src: "/icons/strong.png", label: `Strong: ${exercise.apps.strong}` } : null,
  ].filter(Boolean) as { src: string; label: string }[]
  if (!marks.length) return null
  return (
    <span className={cn("inline-flex -space-x-1", className)}>
      {marks.map((m) => (
        <img key={m.src} src={m.src} alt={m.label} title={m.label} className="size-4 rounded-[4px] ring-2 ring-background" />
      ))}
    </span>
  )
}
