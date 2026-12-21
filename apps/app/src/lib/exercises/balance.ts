import type { Exercise, Muscle } from "./types"

/** Muscle groups gathered into regions, so a day's balance reads at a glance. */
export type Region = "push" | "pull" | "legs" | "core" | "cardio" | "other"

export const REGION: Record<Muscle, Region> = {
  chest: "push", shoulders: "push", triceps: "push",
  lats: "pull", upper_back: "pull", lower_back: "pull", traps: "pull", biceps: "pull", forearms: "pull",
  quadriceps: "legs", hamstrings: "legs", glutes: "legs", calves: "legs", adductors: "legs", abductors: "legs",
  abdominals: "core", full_body: "other", cardio: "cardio",
}

export const REGIONS: { key: Region; label: string }[] = [
  { key: "push", label: "Push" },
  { key: "pull", label: "Pull" },
  { key: "legs", label: "Legs" },
  { key: "core", label: "Core" },
  { key: "cardio", label: "Cardio" },
  { key: "other", label: "Full body" },
]

/** One day's share of working sets by region, largest first. Empty for a day with no exercises. */
export type DayBalance = { name: string; parts: { region: Region; share: number }[] }

/**
 * The region an exercise trains. A coach's own exercise isn't in the library, so we don't know what it works:
 * timed or measured in distance (a run, a row) it counts as cardio, and otherwise it's left out (null).
 */
export function regionOf(e: Pick<Exercise, "muscle" | "measure" | "custom">): Region | null {
  if (!e.custom) return REGION[e.muscle]
  return e.measure === "duration" || e.measure === "distance_duration" ? "cardio" : null
}

export function dayBalance(name: string, items: { exercise: Pick<Exercise, "muscle" | "measure" | "custom">; sets: number }[]): DayBalance {
  const totals = new Map<Region, number>()
  for (const { exercise, sets } of items) {
    const r = regionOf(exercise)
    if (!r) continue
    totals.set(r, (totals.get(r) ?? 0) + Math.max(1, sets))
  }
  const sum = [...totals.values()].reduce((a, b) => a + b, 0)
  const parts = REGIONS.filter((r) => totals.has(r.key)).map((r) => ({ region: r.key, share: totals.get(r.key)! / sum }))
  return { name, parts }
}
