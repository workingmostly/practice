import { PlanEfforts } from "@/components/conditioning/session-bits"
import { sportsText, type Session } from "@/lib/conditioning"
import { REGIONS, type DayBalance } from "@/lib/exercises/balance"
import { FILL, PlanBalance, ShareBar } from "./plan-balance"

export const daysText = (n: number, sessions: Session[]) => [`${n} day${n === 1 ? "" : "s"}`, sportsText(sessions).toLowerCase()].filter(Boolean).join(" · ")

/**
 * What's in a training plan, as one bar: what its workouts train, how hard its runs and rides are, or for a plan with both,
 * what's trained and how much of the week is running or riding.
 */
export function PlanShares({ balance, sessions, label }: { balance: DayBalance[]; sessions: Session[]; label?: string }) {
  const worked = balance.filter((d) => d.parts.length)
  if (!sessions.length) return <PlanBalance days={balance} label={label} />
  if (!worked.length) return <PlanEfforts sessions={sessions} label={label} />
  const days = worked.length + sessions.length
  const trains = REGIONS.map((r) => ({ key: r.key as string, label: r.label, fill: FILL[r.key], share: worked.reduce((n, d) => n + (d.parts.find((p) => p.region === r.key)?.share ?? 0), 0) / days })).filter((p) => p.share > 0)
  return <ShareBar label={label} parts={[...trains, { key: "sessions", label: sportsText(sessions), fill: "bg-foreground/60", share: sessions.length / days }]} />
}
