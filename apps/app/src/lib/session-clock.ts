import { flatten, seconds, type FlatStep, type Session } from "./conditioning"

/** Where someone is in a session. `since` is when this step began; `paused` is when they stopped, if they have. */
export type Going = { step: number; since: number; paused: number | null; startedAt: number; stopped: number }

export const startSession = (now: number): Going => ({ step: 0, since: now, paused: null, startedAt: now, stopped: 0 })
export const goTo = (g: Going, step: number, now: number): Going => ({ ...g, step, since: now, paused: g.paused === null ? null : now, stopped: g.stopped + (g.paused === null ? 0 : now - g.paused) })
export const pause = (g: Going, now: number): Going => (g.paused === null ? { ...g, paused: now } : g)
export const resume = (g: Going, now: number): Going => (g.paused === null ? g : { ...g, since: g.since + (now - g.paused), stopped: g.stopped + (now - g.paused), paused: null })

/** Time in this step so far, and overall, leaving out any pauses. */
export const inStep = (g: Going, now: number) => (g.paused ?? now) - g.since
export const overall = (g: Going, now: number) => (g.paused ?? now) - g.startedAt - g.stopped

/**
 * Moves past timed steps whose time is up, as many as have gone by: a phone that slept in a pocket catches up. Steps done by
 * distance wait to be tapped. A step past the last means it's finished.
 */
export function catchUp(g: Going, steps: FlatStep[], now: number): Going {
  if (g.paused !== null) return g
  let { step, since } = g
  while (step < steps.length) {
    const ms = seconds(steps[step]) * 1000
    if (!ms || now - since < ms) break
    since += ms
    step++
  }
  return step === g.step ? g : { ...g, step, since }
}

/** What to fill in for them at the end: how far, when the whole session was set by distance. */
export function plannedDistance(s: Session) {
  const steps = flatten(s).filter((x) => x.effort !== "rest")
  if (!steps.length || steps.some((x) => seconds(x))) return null
  const m = steps.reduce((n, x) => n + Number(x.amount) * (x.unit === "km" ? 1000 : x.unit === "mi" ? 1609 : 1), 0)
  return s.sport === "swim" ? { distance: Math.round(m), unit: "m" as const } : { distance: Math.round(m / 100) / 10, unit: "km" as const }
}
