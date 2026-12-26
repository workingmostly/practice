import { z } from "zod"
import { NUTRIENT_KEYS, type Nutrient } from "@/lib/nutrients"

/**
 * The supplements coaches can pick from. What each one is and is used for is in
 * supplement-info.ts, and each links to Examine for the rest. Doses are left for the coach. Nothing here is prescription-only in the UK. Each `id` is also
 * the name of its drawing in public/icons/supplements.svg, and is saved with clients, so don't change one.
 */
type Entry = { id: string; name: string; /** Its page on examine.com. */ examine: string; /** Other names people search for. */ aka?: string }
export const GROUPS: { label: string; items: Entry[] }[] = [
  { label: "Training", items: [
    { id: "creatine", name: "Creatine", examine: "creatine", aka: "monohydrate" },
    { id: "caffeine", name: "Caffeine", examine: "caffeine", aka: "coffee pre-workout" },
    { id: "beta-alanine", name: "Beta-alanine", examine: "beta-alanine" },
    { id: "citrulline", name: "Citrulline", examine: "citrulline", aka: "l-citrulline malate" },
    { id: "beetroot", name: "Beetroot (nitrate)", examine: "nitrate", aka: "beet juice" },
    { id: "sodium-bicarbonate", name: "Sodium bicarbonate", examine: "sodium-bicarbonate", aka: "baking soda" },
    { id: "electrolytes", name: "Electrolytes", examine: "electrolytes", aka: "sodium potassium salt hydration" },
    { id: "betaine", name: "Betaine", examine: "betaine", aka: "tmg trimethylglycine" },
  ] },
  { label: "Protein and amino acids", items: [
    { id: "whey-protein", name: "Whey protein", examine: "whey-protein", aka: "isolate concentrate shake" },
    { id: "casein", name: "Casein", examine: "casein-protein", aka: "milk protein" },
    { id: "pea-protein", name: "Pea protein", examine: "pea-protein", aka: "vegan plant" },
    { id: "collagen", name: "Collagen", examine: "collagen", aka: "peptides" },
    { id: "eaas", name: "EAAs", examine: "essential-amino-acids", aka: "essential amino acids" },
    { id: "bcaas", name: "BCAAs", examine: "branched-chain-amino-acids", aka: "branched chain amino acids leucine" },
    { id: "glutamine", name: "Glutamine", examine: "glutamine", aka: "l-glutamine" },
    { id: "glycine", name: "Glycine", examine: "glycine" },
    { id: "taurine", name: "Taurine", examine: "taurine" },
    { id: "l-tyrosine", name: "L-tyrosine", examine: "l-tyrosine" },
    { id: "l-theanine", name: "L-theanine", examine: "theanine" },
  ] },
  { label: "Vitamins", items: [
    { id: "vitamin-d", name: "Vitamin D", examine: "vitamin-d", aka: "d3" },
    { id: "vitamin-c", name: "Vitamin C", examine: "vitamin-c", aka: "ascorbic acid" },
    { id: "vitamin-b12", name: "Vitamin B12", examine: "vitamin-b12", aka: "cobalamin" },
    { id: "folic-acid", name: "Folic acid", examine: "folic-acid", aka: "folate b9" },
    { id: "vitamin-k", name: "Vitamin K", examine: "vitamin-k", aka: "k2 mk-7" },
    { id: "multivitamin", name: "Multivitamin", examine: "multivitamin" },
  ] },
  { label: "Minerals", items: [
    { id: "magnesium", name: "Magnesium", examine: "magnesium", aka: "glycinate citrate" },
    { id: "zinc", name: "Zinc", examine: "zinc" },
    { id: "iron", name: "Iron", examine: "iron" },
    { id: "calcium", name: "Calcium", examine: "calcium" },
    { id: "selenium", name: "Selenium", examine: "selenium" },
    { id: "iodine", name: "Iodine", examine: "iodine", aka: "kelp" },
  ] },
  { label: "Herbs and plants", items: [
    { id: "ashwagandha", name: "Ashwagandha", examine: "ashwagandha", aka: "ksm-66" },
    { id: "rhodiola", name: "Rhodiola", examine: "rhodiola-rosea", aka: "rosea" },
    { id: "curcumin", name: "Curcumin (turmeric)", examine: "curcumin" },
    { id: "green-tea-extract", name: "Green tea extract", examine: "green-tea-extract", aka: "egcg" },
  ] },
  { label: "Everything else", items: [
    { id: "omega-3", name: "Omega-3", examine: "omega-3-fatty-acids", aka: "fish oil epa dha" },
    { id: "probiotics", name: "Probiotics", examine: "probiotics" },
    { id: "psyllium", name: "Psyllium husk", examine: "psyllium", aka: "fibre" },
    { id: "glucosamine", name: "Glucosamine", examine: "glucosamine" },
    { id: "coenzyme-q10", name: "Coenzyme Q10", examine: "coenzyme-q10", aka: "coq10 ubiquinol" },
    { id: "inositol", name: "Inositol", examine: "inositol", aka: "myo-inositol" },
  ] },
]
/** What most coaches reach for, shown first until we can see what this coach uses. */
const COMMON = ["creatine", "whey-protein", "omega-3", "multivitamin", "magnesium", "vitamin-d", "caffeine", "electrolytes", "zinc", "vitamin-c", "collagen", "ashwagandha"]
const BY_ID = new Map(GROUPS.flatMap((g) => g.items).map((s) => [s.id, s]))
export const inLibrary = (id: string) => BY_ID.has(id)

/** Doses are by weight, not capsules, since brands differ. IU is how some vitamins are labelled. */
export const UNITS = ["g", "mg", "mcg", "IU"] as const
export type Unit = (typeof UNITS)[number]
const DOSE = /^(\d{1,6}(?:\.\d{1,3})?) (g|mg|mcg|IU)$/
/** "5 g" as its parts. Null if there's no dose yet. */
export function parseDose(dose: string): { amount: string; unit: Unit } | null {
  const m = DOSE.exec(dose)
  return m && { amount: m[1], unit: m[2] as Unit }
}
/** The unit each is usually labelled in, to start the dose off. mg for the rest. */
const LABELLED: Partial<Record<Unit, string[]>> = {
  g: ["creatine", "whey-protein", "casein", "pea-protein", "collagen", "eaas", "bcaas", "glutamine", "glycine", "taurine", "beta-alanine", "citrulline", "sodium-bicarbonate", "betaine", "psyllium", "inositol"],
  mcg: ["vitamin-b12", "folic-acid", "vitamin-k", "selenium", "iodine"],
  IU: ["vitamin-d"],
}
export const usualUnit = (id: string): Unit => UNITS.find((u) => LABELLED[u]?.includes(id)) ?? "mg"

export const OFTEN = [
  { value: "daily", label: "Every day" },
  { value: "twice", label: "Twice a day" },
  { value: "three", label: "3 times a day" },
  { value: "training", label: "Training days" },
  { value: "rest", label: "Rest days" },
  { value: "weekly", label: "Once a week" },
  { value: "needed", label: "When needed" },
] as const
/** In the order of a day, which is the order clients see them in. */
export const WHEN = [
  { value: "morning", label: "Morning" },
  { value: "meal", label: "With a meal" },
  { value: "before", label: "Before training" },
  { value: "after", label: "After training" },
  { value: "evening", label: "Evening" },
  { value: "bed", label: "Before bed" },
  { value: "any", label: "Any time" },
] as const
export const ANSWERS = [
  { value: "most", label: "Most days" },
  { value: "some", label: "Sometimes" },
  { value: "rarely", label: "Not really" },
] as const
export type Answer = (typeof ANSWERS)[number]["value"]

const values = <T extends readonly { value: string }[]>(o: T) => o.map((x) => x.value) as [T[number]["value"], ...T[number]["value"][]]

/** At most this many in a plan, or for one client. */
export const MOST = 30

const Item = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(80),
  /** Only for the coach's own: where to read about it. */
  link: z.url({ protocol: /^https?$/ }).max(2000).nullable(),
  dose: z.union([z.literal(""), z.string().regex(DOSE, "Check the doses: they should be a number, such as 5 g.")]),
  often: z.enum(values(OFTEN)),
  when: z.enum(values(WHEN)),
  note: z.string().trim().max(200),
  /** What one dose has in it, copied from the label. For ones where the name doesn't say, such as a multivitamin. */
  contains: z.array(z.object({ n: z.enum(NUTRIENT_KEYS as [Nutrient, ...Nutrient[]]), v: z.number().positive().max(100000) })).max(NUTRIENT_KEYS.length).optional(),
})
export type SupplementItem = z.infer<typeof Item>
export const Items = z.array(Item).max(MOST, `That's more than ${MOST} supplements.`)

/** A saved list. Anything in it that isn't right is left out, rather than breaking the page or a client's link. */
export const toItems = (v: unknown): SupplementItem[] =>
  Array.isArray(v) ? v.flatMap((x) => { const p = Item.safeParse(x); return p.success ? [p.data] : [] }) : []

/** One of the coach's own supplements. */
export type OwnSupplement = { id: string; name: string; link_url: string | null }

/**
 * Starting points for a plan that's only supplements, which becomes the coach's own once saved. They say when, where that's the usual way to
 * take it, but never how much: the coach sets that.
 */
export const SUPPLEMENT_TEMPLATES: { key: string; name: string; summary: string; items: [id: string, change?: Partial<SupplementItem>][] }[] = [
  { key: "everyday", name: "Everyday basics", summary: "A simple start for most clients.", items: [["multivitamin", { when: "meal" }], ["omega-3", { when: "meal" }], ["vitamin-d", { when: "meal" }], ["magnesium", { when: "evening" }]] },
  { key: "strength", name: "Strength and muscle", summary: "For clients who mostly lift.", items: [["creatine"], ["whey-protein"], ["caffeine", { often: "training", when: "before" }]] },
  { key: "endurance", name: "Endurance", summary: "For runners, cyclists and triathletes.", items: [["electrolytes", { often: "training" }], ["caffeine", { often: "training", when: "before" }], ["beetroot", { often: "training", when: "before" }]] },
  { key: "plant-based", name: "Plant-based", summary: "What a vegan diet can be short of.", items: [["vitamin-b12"], ["vitamin-d", { when: "meal" }], ["omega-3", { when: "meal" }], ["iodine"], ["creatine"], ["pea-protein"]] },
]
export const fromTemplate = (key: string) => {
  const t = SUPPLEMENT_TEMPLATES.find((x) => x.key === key)
  return t && { name: t.name, items: t.items.flatMap(([id, change]) => { const s = BY_ID.get(id); return s ? [{ ...newItem(s), ...change }] : [] }) }
}

/** How many of a coach's clients and plans each supplement is in. */
export function countUses(lists: SupplementItem[][]) {
  const uses: Record<string, number> = {}
  for (const { id } of lists.flat()) uses[id] = (uses[id] ?? 0) + 1
  return uses
}

export type Choice = { id: string; name: string; aka?: string; link?: string | null }
/**
 * Everything to pick from, each once. The coach's most used come first, topped up with the common ones. Something
 * less common has to be used twice to get there, so a one-off doesn't push out what they'd expect to see.
 * Without `uses` it's only by kind, for reading up rather than choosing.
 */
export function libraryFor(uses: Record<string, number> | null, own: OwnSupplement[]): { label: string; items: Choice[] }[] {
  const mine: Choice[] = own.map((o) => ({ id: o.id, name: o.name, link: o.link_url }))
  const all: Choice[] = [...GROUPS.flatMap((g) => g.items), ...mine]
  const common = (id: string) => (COMMON.includes(id) ? COMMON.indexOf(id) : COMMON.length)
  const often = !uses ? [] : all
    .filter((s) => COMMON.includes(s.id) || (uses[s.id] ?? 0) > 1)
    .sort((a, b) => (uses[b.id] ?? 0) - (uses[a.id] ?? 0) || common(a.id) - common(b.id))
    .slice(0, COMMON.length)
  const rest = (items: Choice[]) => items.filter((s) => !often.includes(s))
  return [
    { label: "Frequently added", items: often },
    { label: "Your own", items: rest(mine) },
    ...GROUPS.map((g) => ({ label: g.label, items: rest(g.items) })),
  ].filter((g) => g.items.length)
}

/** Just picked: every day, any time, and the dose for the coach to fill in. */
export const newItem = (s: { id: string; name: string; link?: string | null }): SupplementItem =>
  ({ id: s.id, name: s.name, link: s.link ?? null, dose: "", often: "daily", when: "any", note: "" })

/** Where to read about one: Examine for the library, the coach's own link for theirs. */
export function readMore(s: { id: string; link?: string | null }) {
  const e = BY_ID.get(s.id)
  return e ? `https://examine.com/supplements/${e.examine}/` : s.link ?? null
}

export const labelIn = (options: readonly { value: string; label: string }[], v: string) => options.find((o) => o.value === v)?.label ?? ""
export const doseLine = (i: SupplementItem) => [i.dose, labelIn(OFTEN, i.often)].filter(Boolean).join(" · ")
export const byTimeOfDay = (items: SupplementItem[]) => {
  const at = (i: SupplementItem) => WHEN.findIndex((w) => w.value === i.when)
  return [...items].sort((a, b) => at(a) - at(b))
}

/** Adds a plan's or template's supplements to what's there already. Anything they're already on keeps its own dose. */
export function addItems(has: SupplementItem[], stack: SupplementItem[]) {
  const on = new Set(has.map((i) => i.id))
  return [...has, ...stack.filter((i) => !on.has(i.id))].slice(0, MOST)
}
/** A template's notes after the ones already there, unless they're in there. */
export const addNotes = (has: string | null, more: string | null) =>
  (!more || has?.includes(more) ? has : has ? `${has}\n\n${more}` : more)?.slice(0, 4000) ?? null

export const matches = (s: { name: string; aka?: string }, q: string) =>
  `${s.name} ${s.aka ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())

export const sameItems = (a: SupplementItem[], b: SupplementItem[]) => JSON.stringify(a) === JSON.stringify(b)

/** What happens to what a client takes when they're given a plan with supplements of its own. */
export const CHOICES = ["keep", "add", "replace"] as const
export type OnNewPlan = (typeof CHOICES)[number]
/**
 * What to save for a client who's changing plan. `own` is their own list, or null if they've been taking what was in
 * their last plan (`was`). Nothing they take is ever dropped, or swapped for the new plan's, without the coach saying so.
 */
export function onNewPlan(own: SupplementItem[] | null, was: SupplementItem[], next: SupplementItem[], choice?: OnNewPlan): "ask" | "leave" | "follow" | { items: SupplementItem[] } {
  const now = own ?? was
  if (!now.length) return own ? "follow" : "leave"
  if (!next.length) return own ? "leave" : { items: now }
  if (sameItems(now, next)) return own ? "follow" : "leave"
  if (!choice) return "ask"
  return choice === "replace" ? "follow" : { items: choice === "add" ? addItems(now, next) : now }
}

/** What a client's link shows of it. */
export type SharedSupplements = { items: unknown; notes: string | null; answer: string | null; answer_note: string | null; answered_at: string | null }
