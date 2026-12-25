/**
 * Practice's nutrition templates: how a day's calories are split, for the coach to put a client's own calories to.
 * They never suggest how many calories. Shares are percentages of calories, and add up to 100.
 */
export type Split = { protein: number; carbs: number; fat: number }
export type NutritionTemplate = { key: string; name: string; meta: string; summary: string; split: Split }

export const NUTRITION_TEMPLATES: NutritionTemplate[] = [
  { key: "balanced", name: "Balanced", meta: "Most goals", summary: "An even mix that suits most clients and most ways of eating.", split: { protein: 25, carbs: 45, fat: 30 } },
  { key: "high_protein", name: "Higher protein", meta: "Muscle and fat loss", summary: "More protein, for clients building muscle or holding on to it while they lose weight.", split: { protein: 35, carbs: 35, fat: 30 } },
  { key: "high_carb", name: "Higher carb", meta: "Endurance and hard training", summary: "More carbs to fuel runners, cyclists and anyone training most days.", split: { protein: 20, carbs: 55, fat: 25 } },
  { key: "low_carb", name: "Lower carb", meta: "Preference", summary: "Fewer carbs and more fat, for clients who like to eat that way. Anyone with diabetes should speak to their diabetes team first.", split: { protein: 30, carbs: 25, fat: 45 } },
]

/** The grams that split comes to for a day's calories. */
export const gramsFor = (calories: number, s: Split) => ({
  protein_g: Math.round((calories * s.protein) / 400), carbs_g: Math.round((calories * s.carbs) / 400), fat_g: Math.round((calories * s.fat) / 900),
})
