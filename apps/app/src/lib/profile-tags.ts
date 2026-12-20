import { coachesNutrition, coachesTraining, type Offers } from "@/lib/offers"

/**
 * Common tags for a coach's profile, to pick from instead of typing. Coaches can still add their
 * own. "Online" isn't one: it's its own switch on the profile.
 */
export const TAG_GROUPS = [
  {
    name: "Training",
    needs: "training",
    tags: [
      "Strength training", "Muscle building", "Weight loss", "Body recomposition", "Powerlifting", "Olympic weightlifting",
      "Bodybuilding", "Functional fitness", "Mobility", "Running", "Endurance", "Hyrox", "CrossFit", "Calisthenics",
      "Kettlebells", "Boxing", "Pilates", "Yoga", "Sports performance", "Injury rehab",
    ],
  },
  {
    name: "Nutrition",
    needs: "nutrition",
    tags: [
      "Nutrition coaching", "Fat loss", "Macro coaching", "Meal planning", "Sports nutrition", "Habit coaching",
      "Plant-based", "Gut health", "Intuitive eating", "Diabetes", "PCOS",
    ],
  },
  {
    name: "Who you help",
    needs: null,
    tags: ["Beginners", "Women", "Pre and postnatal", "Menopause", "Older adults", "Busy professionals", "Athletes", "Teens"],
  },
  {
    name: "How you coach",
    needs: null,
    tags: ["In person", "Hybrid coaching", "Small groups", "Accountability", "Lifestyle coaching"],
  },
] as const

export type TagGroup = { name: string; tags: readonly string[] }

/** The groups in the order that suits the practice: what it coaches first, the rest after. */
export function tagGroupsFor(offers: Offers): TagGroup[] {
  const fits = (g: (typeof TAG_GROUPS)[number]) =>
    g.needs === "training" ? coachesTraining(offers) : g.needs === "nutrition" ? coachesNutrition(offers) : true
  return [...TAG_GROUPS.filter(fits), ...TAG_GROUPS.filter((g) => !fits(g))]
}

/** The same tag, whatever its case or spacing: "strength  Training" is "Strength training". */
export const sameTag = (a: string, b: string) => a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase()

export const MAX_TAGS = 12
export const MAX_TAG_LENGTH = 40
