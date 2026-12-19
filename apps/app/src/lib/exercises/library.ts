import LIBRARY from "./library.json"
import { STARTER_EXERCISES } from "./starter"
import type { Exercise } from "./types"

/**
 * Practice's exercise library: the hand-named starter exercises (matched to Strong and Hevy) first,
 * then the rest of free-exercise-db. Where a starter is the same exercise as a free-exercise-db one,
 * the starter takes its place and borrows its instructions and level.
 */
export const STARTER_SOURCE: Record<string, string> = {
  "bench-press-barbell": "fx-barbell-bench-press-medium-grip",
  "incline-bench-press-barbell": "fx-barbell-incline-bench-press-medium-grip",
  "bench-press-dumbbell": "fx-dumbbell-bench-press",
  "chest-fly-dumbbell": "fx-dumbbell-flyes",
  "cable-crossover": "fx-cable-crossover",
  "push-up": "fx-pushups",
  "dip": "fx-dips-triceps-version",
  "overhead-press-barbell": "fx-standing-military-press",
  "shoulder-press-dumbbell": "fx-dumbbell-shoulder-press",
  "lateral-raise-dumbbell": "fx-side-lateral-raise",
  "lateral-raise-cable": "fx-cable-seated-lateral-raise",
  "face-pull": "fx-face-pull",
  "reverse-fly-dumbbell": "fx-reverse-flyes",
  "pull-up": "fx-pullups",
  "chin-up": "fx-chin-up",
  "lat-pulldown": "fx-wide-grip-lat-pulldown",
  "bent-over-row-barbell": "fx-bent-over-barbell-row",
  "shrug-dumbbell": "fx-dumbbell-shrug",
  "deadlift-barbell": "fx-barbell-deadlift",
  "romanian-deadlift-barbell": "fx-romanian-deadlift",
  "romanian-deadlift-dumbbell": "fx-stiff-legged-dumbbell-deadlift",
  "hip-thrust-barbell": "fx-barbell-hip-thrust",
  "glute-bridge": "fx-barbell-glute-bridge",
  "back-squat-barbell": "fx-barbell-squat",
  "goblet-squat": "fx-goblet-squat",
  "hack-squat": "fx-hack-squat",
  "leg-press": "fx-leg-press",
  "bulgarian-split-squat": "fx-split-squat-with-dumbbells",
  "walking-lunge-dumbbell": "fx-dumbbell-lunges",
  "step-up-dumbbell": "fx-dumbbell-step-ups",
  "leg-extension": "fx-leg-extensions",
  "lying-leg-curl": "fx-lying-leg-curls",
  "seated-leg-curl": "fx-seated-leg-curl",
  "hip-abduction": "fx-thigh-abductor",
  "hip-adduction": "fx-thigh-adductor",
  "standing-calf-raise": "fx-standing-calf-raises",
  "seated-calf-raise": "fx-seated-calf-raise",
  "bicep-curl-barbell": "fx-barbell-curl",
  "bicep-curl-dumbbell": "fx-dumbbell-bicep-curl",
  "hammer-curl": "fx-hammer-curls",
  "incline-curl": "fx-incline-dumbbell-curl",
  "preacher-curl": "fx-machine-preacher-curls",
  "triceps-pushdown": "fx-triceps-pushdown",
  "overhead-triceps-extension": "fx-cable-rope-overhead-triceps-extension",
  "skullcrusher": "fx-ez-bar-skullcrusher",
  "close-grip-bench": "fx-close-grip-barbell-bench-press",
  "plank": "fx-plank",
  "hanging-leg-raise": "fx-hanging-leg-raise",
  "cable-crunch": "fx-cable-crunch",
  "ab-wheel": "fx-ab-roller",
  "dead-bug": "fx-dead-bug",
  "pallof-press": "fx-pallof-press",
  "farmers-carry": "fx-farmers-walk",
  "kettlebell-swing": "fx-one-arm-kettlebell-swings",
  "power-clean": "fx-power-clean",
  "box-jump": "fx-front-box-jump",
  "rowing-machine": "fx-rowing-stationary",
  "treadmill-run": "fx-running-treadmill",
  "assault-bike": "fx-air-bike",
  "front-squat-barbell": "fx-front-barbell-squat",
  "seated-row-cable": "fx-seated-cable-rows",
  "one-arm-row-dumbbell": "fx-one-arm-dumbbell-row",
  "t-bar-row": "fx-t-bar-row-with-handle",
  "incline-bench-press-dumbbell": "fx-incline-dumbbell-press",
}

const raw = LIBRARY as Exercise[]
const byId = new Map(raw.map((e) => [e.id, e]))
const replaced = new Set(Object.values(STARTER_SOURCE))

export const EXERCISES: Exercise[] = [
  ...STARTER_EXERCISES.map((s) => {
    const src = STARTER_SOURCE[s.id] ? byId.get(STARTER_SOURCE[s.id]) : undefined
    return { ...s, level: src?.level, category: src?.category ?? "strength", sourceId: src?.id }
  }),
  ...raw.filter((e) => !replaced.has(e.id)),
]
