import type { Nutrients } from "@/lib/nutrients"
import type { SharedSupplements } from "@/lib/supplements"

/** What a client logs from their nutrition link, and how it adds up. */
export const MEALS = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snacks", label: "Snacks" },
] as const
export type Meal = (typeof MEALS)[number]["value"]

/** Calories are null for something a client logged with the numbers hidden, which nobody knows. */
export type Macros = { calories: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null }
/** `code` and `grams` are for food picked from the food tables. */
export type Food = Macros & { name: string; code?: string | null; grams?: number | null; nutrients?: Nutrients | null }
export type FoodEntry = Food & { id: string; meal: string }

export const HUNGER = [{ value: "hungry", label: "Still hungry" }, { value: "comfortable", label: "Comfortable" }, { value: "full", label: "Too full" }] as const
export const MOODS = [{ value: "good", label: "Good" }, { value: "okay", label: "Okay" }, { value: "low", label: "Low" }] as const
/** How they felt around a meal. */
export type Feeling = { meal: string; hunger: string | null; mood: string | null; note: string | null }
/** "Comfortable · Good", without the note. */
export const feelingText = (f: Feeling) => [HUNGER.find((h) => h.value === f.hunger)?.label, f.mood && `Mood: ${MOODS.find((m) => m.value === f.mood)?.label.toLowerCase()}`].filter(Boolean).join(" · ")

/** Something the coach has added from their own library. */
export type PlanDocument = { id: string; title: string; url: string; kind: string; provider: string | null }

/** Everything the link shows for one day. */
export type SharedNutrition = {
  day: string
  client: string
  practice: { name: string; accent: string }
  /** Null when they only have supplements: there's nothing to log food against. */
  plan: { name: string; calories: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null; link_url: string | null; notes: string | null; extras?: unknown } | null
  documents?: PlanDocument[]
  feelings?: Feeling[]
  supplements: SharedSupplements | null
  entries: FoodEntry[]
  recent: Food[]
}

/** How far back a client can add or remove food. The database checks this too. */
export const DAYS_BACK = 6

const tidy = (n: number) => Math.round(n * 10) / 10

export function total(foods: Macros[]) {
  const sum = (k: keyof Macros) => tidy(foods.reduce((n, f) => n + Number(f[k] ?? 0), 0))
  return { calories: sum("calories"), protein_g: sum("protein_g"), carbs_g: sum("carbs_g"), fat_g: sum("fat_g") }
}

/** Calories from macros: 4 a gram for protein and carbs, 9 for fat. */
export const caloriesFrom = (m: { protein_g: number | null; carbs_g: number | null; fat_g: number | null }) =>
  Math.round((m.protein_g ?? 0) * 4 + (m.carbs_g ?? 0) * 4 + (m.fat_g ?? 0) * 9)

/** A date as YYYY-MM-DD where the person is. */
export const localDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

/** Moves a YYYY-MM-DD date by whole days, whatever the clocks do. */
export function shiftDay(day: string, by: number) {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + by)
  return d.toISOString().slice(0, 10)
}

/** Logged food grouped by day, newest first, each with its total. */
export function byDay<T extends Macros & { day: string }>(logs: T[]) {
  const days = new Map<string, T[]>()
  for (const l of logs) days.set(l.day, [...(days.get(l.day) ?? []), l])
  return [...days].sort(([a], [b]) => b.localeCompare(a)).map(([day, foods]) => ({ day, foods, total: total(foods) }))
}
