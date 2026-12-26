import { z } from "zod"

/**
 * Conditioning: running, cycling, swimming and so on. Where a strength day is exercises and sets, a session is steps:
 * how far or how long, and how hard, some of them repeated. Kept close to how a watch thinks of a workout, so it can be
 * sent to one later.
 */
export const SPORTS = { run: "Run", cycle: "Cycle", swim: "Swim", row: "Row", other: "Other" } as const
export type Sport = keyof typeof SPORTS
export const EFFORTS = { rest: "Rest", easy: "Easy", steady: "Steady", hard: "Hard", max: "All out" } as const
export type Effort = keyof typeof EFFORTS
/** How each should feel, for a client who's never trained by effort. */
export const FEELS: Record<Effort, string> = {
  rest: "Stop and get your breath back", easy: "You could chat in full sentences", steady: "You can talk, a sentence at a time",
  hard: "A few words at most", max: "As hard as you can",
}
export const UNITS = { min: "min", sec: "sec", km: "km", m: "m", mi: "miles" } as const
export type Unit = keyof typeof UNITS

const Step = z.object({
  amount: z.string().max(8).regex(/^\d*\.?\d*$/),
  unit: z.enum(["min", "sec", "km", "m", "mi"]),
  effort: z.enum(["rest", "easy", "steady", "hard", "max"]),
  /** Anything more exact, in the coach's words: a pace, a heart rate, a zone. */
  target: z.string().max(60),
})
const Block = z.object({ times: z.number().int().min(1).max(50), steps: z.array(Step).min(1).max(10) })
export const SessionSchema = z.object({ sport: z.enum(["run", "cycle", "swim", "row", "other"]), note: z.string().max(1000), blocks: z.array(Block).max(30) })
export type Step = z.infer<typeof Step>
export type Block = z.infer<typeof Block>
export type Session = z.infer<typeof SessionSchema>

export const blankSession = (sport: Sport = "run"): Session => ({ sport, note: "", blocks: [] })
/** Read back from the database. Anything that doesn't fit becomes an empty session, rather than breaking the page. */
export const toSession = (v: unknown): Session => SessionSchema.safeParse(v).data ?? blankSession()

const num = (s: string) => Number.parseFloat(s) || 0
export const isTimed = (s: Step) => s.unit === "min" || s.unit === "sec"
export const seconds = (s: Step) => (s.unit === "min" ? num(s.amount) * 60 : s.unit === "sec" ? num(s.amount) : 0)
const km = (s: Step) => (s.unit === "km" ? num(s.amount) : s.unit === "m" ? num(s.amount) / 1000 : s.unit === "mi" ? num(s.amount) * 1.609 : 0)

/** Everyday minutes per km, only to guess how long a distance takes. */
const PACE: Record<Sport, Record<Effort, number>> = {
  run: { rest: 12, easy: 6.75, steady: 6, hard: 5.25, max: 4.5 },
  cycle: { rest: 4, easy: 2.6, steady: 2.2, hard: 1.9, max: 1.6 },
  swim: { rest: 35, easy: 26, steady: 23, hard: 20, max: 18 },
  row: { rest: 8, easy: 5.2, steady: 4.7, hard: 4.2, max: 3.8 },
  other: { rest: 12, easy: 6.75, steady: 6, hard: 5.25, max: 4.5 },
}
export const stepMinutes = (s: Step, sport: Sport) => (isTimed(s) ? seconds(s) / 60 : km(s) * PACE[sport][s.effort])

/** A rough length, to the nearest 5 minutes. Null when there's nothing in it. */
export function sessionMinutes(s: Session) {
  const m = s.blocks.reduce((n, b) => n + b.times * b.steps.reduce((t, x) => t + stepMinutes(x, s.sport), 0), 0)
  return m ? Math.max(5, Math.round(m / 5) * 5) : null
}

/** Every step in the order it's done, with where it is in its repeats. The last recovery before moving on is kept: it's what the coach wrote. */
export type FlatStep = Step & { round: number; rounds: number }
export const flatten = (s: Session): FlatStep[] =>
  s.blocks.flatMap((b) => Array.from({ length: b.times }, (_, i) => b.steps.filter((x) => num(x.amount) > 0).map((x) => ({ ...x, round: i + 1, rounds: b.times }))).flat())

export const amountText = (s: Pick<Step, "amount" | "unit">) => (num(s.amount) ? `${num(s.amount)} ${s.unit === "mi" && num(s.amount) === 1 ? "mile" : UNITS[s.unit]}` : "–")

/** What to call a step on its own: an easy one at either end of something harder is a warm-up or cool-down. */
export function blockName(s: Session, i: number): string | null {
  const b = s.blocks[i]
  if (!b) return null
  const harder = s.blocks.some((x) => x.times > 1 || x.steps.some((y) => y.effort !== "easy" && y.effort !== "rest"))
  if (!harder || b.times > 1 || b.steps.length > 1 || b.steps[0].effort !== "easy") return null
  return i === 0 ? "Warm up" : i === s.blocks.length - 1 ? "Cool down" : null
}

/** Minutes at each effort across some sessions, for the bar on a plan's card. */
export function effortShares(sessions: Session[]) {
  const total: Record<Effort, number> = { easy: 0, steady: 0, hard: 0, max: 0, rest: 0 }
  for (const s of sessions) for (const b of s.blocks) for (const x of b.steps) total[x.effort] += b.times * stepMinutes(x, s.sport)
  const all = Object.values(total).reduce((a, b) => a + b, 0)
  return all ? (Object.keys(total) as Effort[]).filter((e) => total[e] > 0).map((e) => ({ effort: e, share: total[e] / all })) : []
}

/** "Run", or "Run and cycle". */
export function sportsText(sessions: Session[]) {
  const names = [...new Set(sessions.map((s) => SPORTS[s.sport]))].map((n, i) => (i ? n.toLowerCase() : n))
  return new Intl.ListFormat("en-GB").format(names)
}

/** What a client says about a session they've done. Saved on the workout's one entry. */
export const DoneSchema = z.object({
  sport: z.enum(["run", "cycle", "swim", "row", "other"]),
  minutes: z.number().min(0).max(1440).nullable(),
  distance: z.number().min(0).max(100_000).nullable(),
  unit: z.enum(["km", "m", "mi"]),
  /** Out of 10. */
  effort: z.number().int().min(1).max(10).nullable(),
  note: z.string().max(500),
})
export type DoneSession = z.infer<typeof DoneSchema>

/** "5.2 km in 32 min" */
export function doneText(d: Pick<DoneSession, "minutes" | "distance" | "unit">) {
  const far = d.distance ? amountText({ amount: String(d.distance), unit: d.unit }) : null
  return far && d.minutes ? `${far} in ${d.minutes} min` : far ?? (d.minutes ? `${d.minutes} min` : "Done")
}
