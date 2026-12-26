/**
 * What a practice coaches. It decides which parts of Practice the coach sees: the menu, what's in the builders,
 * templates, apps and client profiles. Nothing is deleted when it changes: whatever's hidden comes back when it's
 * ticked again, and a plan that already uses something keeps showing it.
 */
export const COACHING = [
  {
    area: "training", label: "Training",
    items: [
      { value: "strength", label: "Strength", description: "Gym and home workouts, set by set" },
      { value: "conditioning", label: "Conditioning", description: "Runs, rides, swims and rows" },
    ],
  },
  {
    area: "nutrition", label: "Nutrition",
    items: [
      { value: "macros", label: "Calories and macros", description: "Daily targets, and a food diary for clients" },
      { value: "detail", label: "Detailed nutrition", description: "Vitamins and minerals, foods, meal ideas and a fuller diary" },
      { value: "supplements", label: "Supplements", description: "What to take, how much and when" },
    ],
  },
] as const

export type Offer = (typeof COACHING)[number]["items"][number]["value"]
export type Area = (typeof COACHING)[number]["area"]
export type Offers = readonly Offer[]

export const ALL_OFFERS: Offers = COACHING.flatMap((g) => g.items.map((i) => i.value))
export const isOffer = (v: unknown): v is Offer => ALL_OFFERS.includes(v as Offer)

/** What's saved, in the order above. Everything, for a practice that hasn't chosen. */
export function toOffers(v: unknown): Offers {
  const picked = Array.isArray(v) ? ALL_OFFERS.filter((o) => v.includes(o)) : []
  return picked.length ? picked : ALL_OFFERS
}

export const inArea = (o: Offers, area: Area) => COACHING.find((g) => g.area === area)!.items.filter((i) => o.includes(i.value)).map((i) => i.value as Offer)
export const coachesTraining = (o: Offers) => inArea(o, "training").length > 0
export const coachesNutrition = (o: Offers) => inArea(o, "nutrition").length > 0
/** Food, so not only supplements: there are targets to set, and a diary to keep. */
export const coachesFood = (o: Offers) => o.includes("macros") || o.includes("detail")

/** Something that needs one kind of coaching, or anything in an area. */
export type Needs = Offer | Area
export const meets = (o: Offers, needs: Needs | null | undefined) =>
  !needs || (needs === "training" ? coachesTraining(o) : needs === "nutrition" ? coachesNutrition(o) : o.includes(needs))
