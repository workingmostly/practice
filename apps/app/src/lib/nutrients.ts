/**
 * What a nutrition plan can ask for beyond calories and macros, and what the detailed diary adds up.
 * `uk` is the government's daily amount for adults: [women 19 to 49, women 50 to 64, men 19 to 64].
 * From Government Dietary Recommendations, Public Health England, 2016. Saturated fat is the NHS's daily limit.
 */
export type Group = "women" | "women50" | "men"
export const GROUPS: { value: Group; label: string }[] = [
  { value: "women", label: "Women 19 to 49" }, { value: "women50", label: "Women 50 to 64" }, { value: "men", label: "Men 19 to 64" },
]
type Def = { label: string; unit: "g" | "mg" | "µg"; aim: "min" | "max"; uk?: [number, number, number]; kind: "food" | "mineral" | "vitamin" }

export const NUTRIENTS = {
  fibre: { label: "Fibre", unit: "g", aim: "min", uk: [30, 30, 30], kind: "food" },
  // The UK's limit is for free sugars, which the food tables don't have, so there's no amount to suggest.
  sugars: { label: "Total sugar", unit: "g", aim: "max", kind: "food" },
  saturates: { label: "Saturated fat", unit: "g", aim: "max", uk: [20, 20, 30], kind: "food" },
  salt: { label: "Salt", unit: "g", aim: "max", uk: [6, 6, 6], kind: "food" },
  iron: { label: "Iron", unit: "mg", aim: "min", uk: [14.8, 8.7, 8.7], kind: "mineral" },
  calcium: { label: "Calcium", unit: "mg", aim: "min", uk: [700, 700, 700], kind: "mineral" },
  magnesium: { label: "Magnesium", unit: "mg", aim: "min", uk: [270, 270, 300], kind: "mineral" },
  potassium: { label: "Potassium", unit: "mg", aim: "min", uk: [3500, 3500, 3500], kind: "mineral" },
  zinc: { label: "Zinc", unit: "mg", aim: "min", uk: [7, 7, 9.5], kind: "mineral" },
  iodine: { label: "Iodine", unit: "µg", aim: "min", uk: [140, 140, 140], kind: "mineral" },
  selenium: { label: "Selenium", unit: "µg", aim: "min", uk: [60, 60, 75], kind: "mineral" },
  vitamin_a: { label: "Vitamin A", unit: "µg", aim: "min", uk: [600, 600, 700], kind: "vitamin" },
  b12: { label: "Vitamin B12", unit: "µg", aim: "min", uk: [1.5, 1.5, 1.5], kind: "vitamin" },
  vitamin_c: { label: "Vitamin C", unit: "mg", aim: "min", uk: [40, 40, 40], kind: "vitamin" },
  vitamin_d: { label: "Vitamin D", unit: "µg", aim: "min", uk: [10, 10, 10], kind: "vitamin" },
  folate: { label: "Folate", unit: "µg", aim: "min", uk: [200, 200, 200], kind: "vitamin" },
} satisfies Record<string, Def>

export type Nutrient = keyof typeof NUTRIENTS
export const NUTRIENT_KEYS = Object.keys(NUTRIENTS) as Nutrient[]
export const nutrient = (n: Nutrient): Def => NUTRIENTS[n]
/** The ones printed on a food label, so a client can type them in. */
export const ON_LABELS: Nutrient[] = ["fibre", "sugars", "saturates", "salt"]

/** The UK amount to start a target from. */
export function ukAmount(n: Nutrient, group: Group) {
  return nutrient(n).uk?.[GROUPS.findIndex((g) => g.value === group)] ?? null
}

/** How much of each is in something. Null, or missing, means nobody knows, which isn't the same as none. */
export type Nutrients = Partial<Record<Nutrient, number | null>>
export type Target = { n: Nutrient; min?: number; max?: number }

export const amount = (v: number, unit: string) => `${Number(v.toFixed(v < 20 ? 1 : 0)).toLocaleString("en-GB")}${unit}`

/** "at least 30g", "up to 6g" or "20g to 30g". */
export function targetText({ n, min, max }: Target) {
  const { unit } = nutrient(n)
  if (min != null && max != null) return `${amount(min, unit)} to ${amount(max, unit)}`
  return min != null ? `at least ${amount(min, unit)}` : max != null ? `up to ${amount(max, unit)}` : ""
}

export type Standing = "low" | "ok" | "high"
export const standing = (v: number, t: Target): Standing => (t.min != null && v < t.min ? "low" : t.max != null && v > t.max ? "high" : "ok")

type Logged = { name: string; nutrients?: Nutrients | null }
/** What a list of foods adds up to, and how many of them we know the amount for. */
export function sumOf(foods: Logged[], n: Nutrient) {
  const known = foods.filter((f) => f.nutrients?.[n] != null)
  return { total: known.reduce((sum, f) => sum + f.nutrients![n]!, 0), known: known.length, of: foods.length }
}

/** An average day of one nutrient, and the foods most of it came from. */
export function averageOf(days: Logged[][], n: Nutrient) {
  const all = days.flat()
  const { total, known, of } = sumOf(all, n)
  const by = new Map<string, number>()
  for (const f of all) if (f.nutrients?.[n]) by.set(f.name, (by.get(f.name) ?? 0) + f.nutrients[n]!)
  const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, v]) => ({ name, share: v / total }))
  return { average: days.length ? total / days.length : 0, known, of, top }
}
