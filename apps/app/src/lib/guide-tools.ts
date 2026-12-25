/** The sums behind the calculators in Practice's guides. Nothing anyone types is sent or saved. */

export const KG_PER_LB = 0.45359237

/** Grams of protein a day for each kilo, from the sources in the protein guide. */
export const PROTEIN_GOALS = {
  build: { label: "Build muscle", low: 1.6, high: 2, why: "With weight training" },
  lose: { label: "Lose fat", low: 1.6, high: 2.2, why: "To hold on to muscle, with weight training" },
  older: { label: "Stay strong over 65", low: 1, high: 1.2, why: "Or more, if you’re active" },
  health: { label: "Just stay healthy", low: 0.75, high: 1.2, why: "The lower number is the UK recommended amount" },
} as const
export type ProteinGoal = keyof typeof PROTEIN_GOALS

const to5 = (n: number) => Math.round(n / 5) * 5
export function proteinTarget(kg: number, goal: ProteinGoal) {
  if (!(kg >= 30 && kg <= 250)) return null
  const { low, high } = PROTEIN_GOALS[goal], a = to5(kg * low), b = to5(kg * high)
  return { low: a, high: b, meal: [to5(a / 4), to5(b / 4)] as const }
}

const DAY = 24 * 60
export const minutesOf = (time: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(time); return m ? +m[1] * 60 + +m[2] : null }
export const clock = (min: number) => { const m = ((Math.round(min / 5) * 5) % DAY + DAY) % DAY; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}` }

/** When to be in bed for 8 hours' sleep, or 7 at the least, leaving a quarter of an hour to drop off. */
export function bedtimes(wake: string) {
  const w = minutesOf(wake)
  if (w === null) return null
  const late = w - 7 * 60 - 15, middle = w - 8 * 60 - 15
  return { bed: clock(middle), latest: clock(late), wind: clock(middle - 60), shower: clock(middle - 90) }
}

/** The last caffeine that should be out of the way, by the stricter of the studies (8.8 and 13.2 hours) and the looser one for a coffee. */
export function caffeineStops(bed: string) {
  const b = minutesOf(bed)
  if (b === null) return null
  return { coffee: clock(b - 9 * 60), latest: clock(b - 4 * 60), strong: clock(b - 13 * 60) }
}

/** A common way to build up to a working weight, in weights you can load on a bar. */
export function warmUpSets(kg: number) {
  if (!(kg >= 10 && kg <= 500)) return null
  const at = (share: number) => Math.round((kg * share) / 2.5) * 2.5
  const plan: [number, number][] = kg < 40 ? [[0.5, 8], [0.75, 4]] : kg < 100 ? [[0.4, 8], [0.6, 5], [0.8, 3]] : [[0.4, 8], [0.6, 5], [0.75, 3], [0.9, 1]]
  return plan.map(([share, reps]) => ({ kg: Math.max(2.5, at(share)), reps }))
}
