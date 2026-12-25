import { z } from "zod"

/**
 * The supplements coaches can pick from. It says what each one is, never what it does for you: that's for Examine,
 * which each links to. Doses are left for the coach. Nothing here is prescription-only in the UK. Each `id` is also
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
const BY_ID = new Map(GROUPS.flatMap((g) => g.items).map((s) => [s.id, s]))
export const inLibrary = (id: string) => BY_ID.has(id)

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

/** At most this many in a stack, or for one client. */
export const MOST = 30

const Item = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(80),
  /** Only for the coach's own: where to read about it. */
  link: z.url({ protocol: /^https?$/ }).max(2000).nullable(),
  dose: z.string().trim().max(60),
  often: z.enum(values(OFTEN)),
  when: z.enum(values(WHEN)),
  note: z.string().trim().max(200),
})
export type SupplementItem = z.infer<typeof Item>
export const Items = z.array(Item).max(MOST, `That's more than ${MOST} supplements.`)

/** A saved list. Anything in it that isn't right is left out, rather than breaking the page or a client's link. */
export const toItems = (v: unknown): SupplementItem[] =>
  Array.isArray(v) ? v.flatMap((x) => { const p = Item.safeParse(x); return p.success ? [p.data] : [] }) : []

/** One of the coach's own supplements. */
export type OwnSupplement = { id: string; name: string; link_url: string | null }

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

/** Adds a stack to what a client already takes. Anything they're already on keeps its own dose. */
export function addStack(has: SupplementItem[], stack: SupplementItem[]) {
  const on = new Set(has.map((i) => i.id))
  return [...has, ...stack.filter((i) => !on.has(i.id))].slice(0, MOST)
}
/** The stack's notes after the client's own, unless they've already got them. */
export const addNotes = (has: string | null, more: string | null) =>
  (!more || has?.includes(more) ? has : has ? `${has}\n\n${more}` : more)?.slice(0, 4000) ?? null

export const matches = (s: { name: string; aka?: string }, q: string) =>
  `${s.name} ${s.aka ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())

/** What a client's link shows of it. */
export type SharedSupplements = { items: unknown; notes: string | null; answer: string | null; answer_note: string | null; answered_at: string | null }
