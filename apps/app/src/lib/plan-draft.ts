import type { NutritionTemplate } from "@/lib/nutrition-templates"
import { nutrient, type Nutrient } from "@/lib/nutrients"
import { toExtras, type Extras, type FoodLine, type FoodList } from "@/lib/plan-extras"
import { toItems, type SupplementItem } from "@/lib/supplements"
import type { Tables } from "@/lib/supabase/types"
import type { Meal } from "@/lib/nutrition"

/** A nutrition plan while it's being typed: numbers are text, and rows can be empty. Empty ones are left out when it's saved. */
export type TargetRow = { n: Nutrient; min: string; max: string; between: boolean }
export type PlanDraft = {
  name: string; calories: string; protein_g: string; carbs_g: string; fat_g: string; notes: string; is_template: boolean
  targets: TargetRow[]
  detailed: boolean; hide_numbers: boolean; no_diary: boolean
  supplements: SupplementItem[]
  // The parts a coach chooses to add. Undefined until they do.
  meals?: Record<Meal, string[]>; foods?: Record<FoodList, FoodLine[]>; content?: string[]; link?: string
}

export function toDraft(plan?: Tables<"nutrition_plans">, template?: NutritionTemplate, start?: Partial<PlanDraft>): PlanDraft {
  const e = plan ? toExtras(plan.extras) : template?.extras ?? {}
  return {
    name: plan?.name ?? template?.name ?? "", notes: plan?.notes ?? "", is_template: plan?.is_template ?? false,
    calories: plan?.calories?.toString() ?? "", protein_g: plan?.protein_g?.toString() ?? "", carbs_g: plan?.carbs_g?.toString() ?? "", fat_g: plan?.fat_g?.toString() ?? "",
    targets: (e.targets ?? []).map((t) => ({ n: t.n, min: t.min?.toString() ?? "", max: t.max?.toString() ?? "", between: t.min != null && t.max != null })),
    detailed: Boolean(e.detailed), hide_numbers: Boolean(e.hide_numbers), no_diary: Boolean(e.no_diary),
    supplements: toItems(plan?.supplements),
    meals: e.meals, foods: e.foods, content: e.content, link: plan?.link_url ?? undefined, ...start,
  }
}

const num = (s: string) => (s.trim() && Number.isFinite(Number(s)) ? Number(s) : undefined)

/** The parts beyond calories, macros and notes, as they're saved. */
export function draftExtras(d: PlanDraft): Extras {
  const targets = d.targets.flatMap((t) => {
    const aim = nutrient(t.n).aim
    const [min, max] = [t.between || aim === "min" ? num(t.min) : undefined, t.between || aim === "max" ? num(t.max) : undefined]
    return min == null && max == null ? [] : [{ n: t.n, ...(min != null ? { min } : {}), ...(max != null ? { max } : {}) }]
  })
  const line = (f: FoodLine) => ({ name: f.name.trim(), ...(f.note?.trim() ? { note: f.note.trim() } : {}) })
  const foods = d.foods && { more: d.foods.more.filter((f) => f.name.trim()).map(line), limit: d.foods.limit.filter((f) => f.name.trim()).map(line), avoid: d.foods.avoid.filter((f) => f.name.trim()).map(line) }
  const said = (l: string[]) => l.map((s) => s.trim()).filter(Boolean)
  const meals = d.meals && { breakfast: said(d.meals.breakfast), lunch: said(d.meals.lunch), dinner: said(d.meals.dinner), snacks: said(d.meals.snacks) }
  return {
    ...(targets.length ? { targets } : {}), ...(foods ? { foods } : {}), ...(meals ? { meals } : {}), ...(d.content ? { content: d.content } : {}),
    ...(d.no_diary ? { no_diary: true } : d.detailed ? { detailed: true, hide_numbers: d.hide_numbers } : {}),
  }
}

/** What the server actions read. */
export function draftForm(d: PlanDraft) {
  const f = new FormData()
  for (const k of ["name", "calories", "protein_g", "carbs_g", "fat_g", "notes"] as const) f.set(k, d[k])
  f.set("link_url", d.link ?? "")
  if (d.is_template) f.set("is_template", "on")
  f.set("supplements", JSON.stringify(d.supplements))
  f.set("extras", JSON.stringify(draftExtras(d)))
  return f
}
