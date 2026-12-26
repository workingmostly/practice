import { z } from "zod"
import { NUTRIENT_KEYS, type Nutrient } from "@/lib/nutrients"

/**
 * What a coach can add to a nutrition plan beyond calories, macros and notes. A plan without any works, and looks, the
 * way it always has, for the coach and the client. Saved in nutrition_plans.extras, with only what's been added.
 */
const amount = z.number().min(0).max(100000)
const FoodLine = z.object({ name: z.string().trim().min(1).max(120), note: z.string().trim().max(200).optional() })
const lines = z.array(FoodLine).max(40)

export const Extras = z.object({
  targets: z.array(z.object({ n: z.enum(NUTRIENT_KEYS as [Nutrient, ...Nutrient[]]), min: amount.optional(), max: amount.optional() })).max(NUTRIENT_KEYS.length).optional(),
  foods: z.object({ more: lines, limit: lines, avoid: lines }).optional(),
  /** What to have at each meal: any one of its options. */
  meals: z.object({ breakfast: z.array(z.string().trim().min(1).max(300)).max(10), lunch: z.array(z.string().trim().min(1).max(300)).max(10), dinner: z.array(z.string().trim().min(1).max(300)).max(10), snacks: z.array(z.string().trim().min(1).max(300)).max(10) }).optional(),
  /** Ids from the content library, Practice's guides included (guide:slug). */
  content: z.array(z.string().max(80)).max(20).optional(),
  /** Clients search for foods and enter amounts, rather than typing the numbers in. */
  detailed: z.boolean().optional(),
  /** The client logs food without seeing calories, macros or targets. */
  hide_numbers: z.boolean().optional(),
  /** Nothing to log: the client only gets what's in the plan, such as supplements. */
  no_diary: z.boolean().optional(),
})
export type Extras = z.infer<typeof Extras>
export type FoodLine = z.infer<typeof FoodLine>
export type FoodList = keyof NonNullable<Extras["foods"]>

export const FOOD_LISTS: { value: FoodList; label: string; add: string }[] = [
  { value: "more", label: "Eat more", add: "Lentils and beans" },
  { value: "limit", label: "Have less", add: "Processed meat" },
  { value: "avoid", label: "Avoid", add: "Grapefruit" },
]

/** Whatever's saved, or nothing. Empty parts go, so a plan only has what the coach put in. */
export function toExtras(v: unknown): Extras {
  const r = Extras.safeParse(v ?? {})
  return r.success ? trimExtras(r.data) : {}
}
export function trimExtras(e: Extras): Extras {
  const out: Extras = {}
  const targets = e.targets?.filter((t) => t.min != null || t.max != null)
  if (targets?.length) out.targets = targets
  if (e.foods && Object.values(e.foods).some((l) => l.length)) out.foods = e.foods
  if (e.meals && Object.values(e.meals).some((l) => l.length)) out.meals = e.meals
  if (e.content?.length) out.content = e.content
  if (e.no_diary) out.no_diary = true
  else if (e.detailed) {
    out.detailed = true
    if (e.hide_numbers) out.hide_numbers = true
  }
  return out
}
export const hasExtras = (e: Extras) => Object.keys(e).length > 0

/** "3 more targets · Foods · Meals", for a plan's card. */
export function extrasText(e: Extras) {
  const bits = [
    e.targets && `${e.targets.length} more ${e.targets.length === 1 ? "target" : "targets"}`, e.foods && "Foods", e.meals && "Meals",
    e.content && `${e.content.length} to read`, e.detailed && "Detailed diary",
  ]
  return bits.filter(Boolean).join(" · ")
}
