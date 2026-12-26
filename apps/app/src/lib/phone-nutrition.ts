import type { Tables } from "@/lib/supabase/types"

type Targets = Pick<Tables<"nutrition_plans">, "calories" | "protein_g" | "carbs_g" | "fat_g">
/** "2,100 kcal · 150 g protein", or null when a plan has no numbers. */
export const targetsText = (p: Targets) => [p.calories && `${p.calories.toLocaleString("en-GB")} kcal`, p.protein_g && `${p.protein_g} g protein`].filter(Boolean).join(" · ") || null
