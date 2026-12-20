/**
 * What a practice coaches: training, nutrition or both. It decides which Library pages,
 * client tabs and columns the coach sees. Nothing is deleted when it changes: the
 * hidden pages and plans come back as soon as it's switched again.
 */
export type Offers = "training" | "nutrition" | "both"

export const OFFERS: { value: Offers; label: string; description: string }[] = [
  { value: "training", label: "Training", description: "Personal trainers, strength coaches and physios" },
  { value: "nutrition", label: "Nutrition", description: "Nutritionists and dietitians" },
  { value: "both", label: "Training and nutrition", description: "Coaches who program training and set nutrition" },
]

export const toOffers = (v: unknown): Offers => (v === "training" || v === "nutrition" ? v : "both")
export const coachesTraining = (o: Offers) => o !== "nutrition"
export const coachesNutrition = (o: Offers) => o !== "training"
