import "server-only"
import FOODS from "./foods.json"
import type { Nutrients } from "@/lib/nutrients"
import { portionsFor, type Portion } from "@/lib/portions"

/**
 * The UK's own food tables, for the detailed diary's search: about 2,600 everyday foods, per 100g. From McCance and
 * Widdowson's Composition of Foods Integrated Dataset 2021, under the Open Government Licence v3.0.
 * scripts/build-foods.py makes foods.json, and says what each column is.
 */
type Row = [code: string, name: string, group: string, ...values: (number | null)[]]
const ROWS = FOODS as unknown as Row[]
const COLUMNS = ["fibre", "sugars", "saturates", "salt", "iron", "calcium", "magnesium", "potassium", "zinc", "iodine", "selenium", "vitamin_a", "b12", "vitamin_c", "vitamin_d", "folate"] as const

export type FoundFood = { code: string; name: string; /** Per 100g. */ calories: number; portions: Portion[]; /** ml for drinks. */ unit: "g" | "ml" }

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/yoghurt/g, "yogurt")
const words = (s: string) => plain(s).split(/[^a-z0-9%]+/).filter(Boolean)
const singular = (w: string) => (w.length > 3 ? w.replace(/ies$/, "y").replace(/(?<=o)es$/, "").replace(/(?<=[^su])s$/, "") : w)

/** What people call things, and what the tables do. */
const ALSO: Record<string, string> = {
  spag: "spaghetti", bolognaise: "bolognese", oatmeal: "porridge", coke: "cola", fries: "chips", mayo: "mayonnaise", zucchini: "courgette", eggplant: "aubergine",
  cilantro: "coriander", shrimp: "prawns", garbanzo: "chick pea", chickpea: "chick pea", chickpeas: "chick pea", hummus: "houmous", wholegrain: "wholemeal", wholewheat: "wholemeal",
  wrap: "tortilla", rasher: "bacon",
}

/** The tables' names, without what a lab needs to know and a person doesn't. */
const shorter = (name: string) => name
  .replace(/ in unsalted water/, "").replace(/, (average|pasteurised|flesh only|meat only|kernel only|kernels|soya bean|standard)\b/g, "").replace(/, (flesh and skin|skin and flesh)/, ", with skin")
  .replace(/, (whole|split), dried, boiled|, dried, boiled/, ", boiled").replace(/, infusion/, "").replace(/, (re-heated|drained)\b/g, "").replace(/chick pea/g, "chickpea").replace(/^Beans, chickpeas/, "Chickpeas").replace(/, chicken, whole/, "")
const times = new Map<string, number>()
for (const r of ROWS) times.set(shorter(r[1]), (times.get(shorter(r[1])) ?? 0) + 1)
/** Only where it still says which one it is. */
const nameOf = (r: Row) => (times.get(shorter(r[1])) === 1 ? shorter(r[1]) : r[1]).slice(0, 120)

const INDEX = ROWS.map((r) => ({ r, words: words(r[1]).map(singular), heads: words(r[1].split(",")[0]).map(singular) }))
const BY_CODE = new Map(ROWS.map((r) => [r[0], r]))

/** The everyday version of each food, so it comes before the unusual ones with the same name. */
const EVERYDAY = new Set((
  "13-638 14-386 19-500 11-970 13-663 18-507 18-470 18-472 17-506 13-633 14-325 11-971 11-972 11-1145 11-981 11-980 11-982 11-763 11-742 11-773 13-503 13-504 13-497 13-496 14-811 13-513 "
  + "12-346 12-539 12-525 12-496 12-360 18-323 19-538 19-478 16-373 16-368 17-833 17-157 17-632 17-175 17-505 11-902 13-523 19-296 19-565 19-322 12-940 12-943 12-944 12-963 14-322 14-323 "
  + "19-496 17-050 13-556 19-481 13-661 13-658 13-520 16-393 16-414 17-654 12-313 12-307 12-596 13-505 13-507 11-724 11-725 14-880 13-499 13-591 14-329 14-327 11-1129 11-722 14-892 14-877 "
  + "14-321 13-536 13-318 11-936 18-531 11-1106 11-788 11-1108 13-491 13-490 13-553 13-534 16-384 14-375 11-869 11-862 11-858 17-704 15-648 16-424 19-509 19-628 13-521 13-573 13-644 14-324 13-529 "
  + "13-570 13-517 13-530 11-925 16-416 16-400 18-356 14-879 17-752 17-755 12-555 12-379 14-319 14-318 16-357 16-359 13-670 17-685 17-661 17-169 17-168 17-038 17-648 17-491 17-749 17-693 14-896"
).split(" "))
const EATEN_COOKED = /^(M|J|DB|DA|A[ABCD])/

/** Up to 20 foods with every word in them, the likeliest first. */
export function searchFoods(q: string): FoundFood[] {
  const asked = words(q).flatMap((w) => (ALSO[w] ?? w).split(" ")).map(singular).filter((w) => !["and", "with", "of", "a", "the", "in", "on"].includes(w))
  if (!asked.length || q.trim().length < 2) return []
  const found: { r: Row; score: number }[] = []
  for (const { r, words: has, heads } of INDEX) {
    let score = -has.length * 0.35
    for (const w of asked) {
      const at = has.findIndex((h) => h.startsWith(w))
      if (at < 0) { score = Number.NEGATIVE_INFINITY; break }
      score += 10 - Math.min(at, 6) + (has[at] === w ? 4 : 0)
    }
    if (score === Number.NEGATIVE_INFINITY) continue
    const name = plain(r[1])
    if (EVERYDAY.has(r[0])) score += 9
    // "Tomatoes, raw" before "Tomato juice".
    if (heads.every((h) => asked.includes(h))) score += 4
    if (name.startsWith("eggs, chicken") && !asked.includes("egg")) score -= 20
    // What's on the plate, rather than what's in the packet.
    if (/\braw\b/.test(name) && EATEN_COOKED.test(r[2]) && !asked.includes("raw")) score -= 4
    if (/\bdried\b(?!, boiled)|powder|dehydrated/.test(name)) score -= 3
    if (/summer|winter|unfortified|, duck|, quail|in salted water/.test(name)) score -= 3
    found.push({ r, score })
  }
  return found.sort((a, b) => b.score - a.score || a.r[1].length - b.r[1].length).slice(0, 20).map(({ r }) => {
    const unit = /^(Q|PA|BA|FC)/.test(r[2]) ? "ml" as const : "g" as const
    return { code: r[0], name: nameOf(r), calories: r[3] ?? 0, portions: portionsFor(r[1], unit), unit }
  })
}

/** What's in an amount of one of them. */
export function foodAmount(code: string, grams: number) {
  const r = BY_CODE.get(code)
  if (!r) return null
  const v = r.slice(3) as (number | null)[]
  const of = (x: number | null, places = 1) => (x === null ? null : Number(((x * grams) / 100).toFixed(places)))
  const nutrients: Nutrients = Object.fromEntries(COLUMNS.map((c, i) => [c, of(v[4 + i], 2)]))
  return { name: nameOf(r), calories: of(v[0], 0) ?? 0, protein_g: of(v[1]), carbs_g: of(v[2]), fat_g: of(v[3]), nutrients }
}
