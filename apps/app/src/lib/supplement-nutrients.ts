import { amount, nutrient, type Nutrient } from "@/lib/nutrients"
import { inLibrary, parseDose, type SupplementItem } from "@/lib/supplements"

/** Where supplements and a plan's targets meet: how much of each nutrient a client's supplements give them. */

/** The ones whose dose is an amount of one nutrient. */
const IS: Record<string, Nutrient> = {
  "vitamin-d": "vitamin_d", "vitamin-c": "vitamin_c", "vitamin-b12": "b12", "folic-acid": "folate", magnesium: "magnesium", zinc: "zinc", iron: "iron", calcium: "calcium", selenium: "selenium", iodine: "iodine",
}
/** Brands differ, or it's the coach's own, so what's in it has to come from the label. */
export const needsLabel = (id: string) => !inLibrary(id) || ["multivitamin", "electrolytes", "psyllium"].includes(id)

const MCG = { g: 1_000_000, mg: 1000, mcg: 1 }
const IN = { g: 1_000_000, mg: 1000, µg: 1 }

/** What one dose gives. Empty when nobody's said, which isn't the same as nothing. */
function inOne(i: SupplementItem): { n: Nutrient; v: number }[] {
  if (i.contains?.length) return i.contains
  const n = IS[i.id], dose = parseDose(i.dose)
  if (!n || !dose) return []
  // 40 IU of vitamin D is 1µg. Nothing else here is measured in IU.
  if (dose.unit === "IU") return n === "vitamin_d" ? [{ n, v: Number(dose.amount) / 40 }] : []
  return [{ n, v: (Number(dose.amount) * MCG[dose.unit]) / IN[nutrient(n).unit] }]
}

/** Doses on an average day. Nobody knows for the others, as it depends on how often they train. */
const A_DAY: Partial<Record<SupplementItem["often"], number>> = { daily: 1, twice: 2, three: 3, weekly: 1 / 7 }

export type Supplied = Partial<Record<Nutrient, { total: number; from: string[] }>>
function addUp(items: SupplementItem[], doses: (i: SupplementItem) => number): Supplied {
  const out: Supplied = {}
  for (const i of items) {
    const times = doses(i)
    if (times) for (const { n, v } of inOne(i)) out[n] = { total: (out[n]?.total ?? 0) + v * times, from: [...(out[n]?.from ?? []), i.name] }
  }
  return out
}
/** What a client's supplements add to an average day. */
export const suppliedBy = (items: SupplementItem[]) => addUp(items, (i) => A_DAY[i.often] ?? 0)

/** What the NHS says to keep to in a day, from supplements: nhs.uk/conditions/vitamins-and-minerals. */
const LIMITS: Partial<Record<Nutrient, number>> = {
  iron: 17, calcium: 1500, magnesium: 400, potassium: 3700, zinc: 25, iodine: 500, selenium: 350, b12: 2000, vitamin_c: 1000, vitamin_d: 100, folate: 1000,
}

const list = (names: string[]) => new Intl.ListFormat("en-GB").format([...new Set(names)])

/** Anything the coach should look at. They may well have a reason, so it never stops them. */
export function supplementNotes(items: SupplementItem[]): string[] {
  const notes: string[] = []
  // On a day they take it, so the ones for training days count in full.
  for (const [n, s] of Object.entries(addUp(items, (i) => A_DAY[i.often] ?? 1)) as [Nutrient, { total: number; from: string[] }][]) {
    const { label, unit } = nutrient(n), limit = LIMITS[n]
    if (limit && s.total > limit) notes.push(`${label} comes to ${amount(s.total, unit)} a day${s.from.length > 1 ? `, from ${list(s.from)}` : ""}. The NHS advises ${amount(limit, unit)} or less from supplements, unless a doctor says otherwise.`)
  }
  const [iron, calcium] = ["iron", "calcium"].map((id) => items.find((i) => i.id === id))
  if (iron && calcium && (iron.when === calcium.when || iron.when === "any" || calcium.when === "any")) notes.push("Iron and calcium are best taken at different times of day. Calcium can stop iron being absorbed.")
  return notes
}

/** "14mg a day from Iron, leaving 0.8mg from food." for a target in a plan. */
export function towards(n: Nutrient, min: number | null, supplied: Supplied) {
  const s = supplied[n]
  if (!s) return null
  const { unit } = nutrient(n)
  const start = `${amount(s.total, unit)} a day from ${list(s.from)}`
  if (!min) return `${start}.`
  return s.total >= min ? `${start}, which covers it.` : `${start}, leaving ${amount(min - s.total, unit)} from food.`
}
