import { Bike, Dumbbell, Footprints, Kayak, Timer, Waves, type LucideIcon } from "lucide-react"
import { FILL, ShareBar } from "@/components/training/plan-balance"
import { EFFORTS, amountText, blockName, effortShares, sessionMinutes, stepMinutes, SPORTS, type Effort, type Session, type Sport, type Step } from "@/lib/conditioning"
import { cn } from "@/lib/utils"

export const SPORT_ICONS: Record<Sport, LucideIcon> = { run: Footprints, cycle: Bike, swim: Waves, row: Kayak, other: Timer }
/** What kind of day it is: a workout, or the sport. */
export function DayIcon({ session, className }: { session?: Session | null; className?: string }) {
  const Icon = session ? SPORT_ICONS[session.sport] : Dumbbell
  return <Icon className={className} />
}
/** The same colours as a strength plan's balance, getting warmer as it gets harder. */
export const EFFORT_FILL: Record<Effort, string> = { rest: FILL.other, easy: FILL.legs, steady: FILL.pull, hard: FILL.push, max: FILL.cardio }
const HEIGHT: Record<Effort, string> = { rest: "h-[18%]", easy: "h-[38%]", steady: "h-[58%]", hard: "h-[80%]", max: "h-full" }

/** The shape of a session: each step as wide as it is long, and as tall as it is hard. `at` is the one being done now. */
export function SessionShape({ session, at, className }: { session: Session; at?: number; className?: string }) {
  const steps = session.blocks.flatMap((b) => Array.from({ length: b.times }, () => b.steps.filter((s) => Number.parseFloat(s.amount) > 0)).flat())
  return (
    <div aria-hidden className={cn("flex h-14 items-end gap-px", className)}>
      {steps.map((s, i) => (
        <span
          key={i}
          className={cn("min-w-[2px] rounded-t-[3px] transition-opacity", HEIGHT[s.effort], EFFORT_FILL[s.effort], at !== undefined && i !== at && (i < at ? "opacity-25" : "opacity-55"))}
          style={{ flexGrow: Math.max(0.2, stepMinutes(s, session.sport)), flexBasis: 0 }}
        />
      ))}
    </div>
  )
}

/** How much of some sessions is easy, steady and hard. */
export function PlanEfforts({ sessions, label }: { sessions: Session[]; label?: string }) {
  return <ShareBar label={label} parts={effortShares(sessions).map((p) => ({ key: p.effort, label: EFFORTS[p.effort], fill: EFFORT_FILL[p.effort], share: p.share }))} />
}

export const sessionSummary = (s: Session) => {
  const m = sessionMinutes(s)
  return m ? `${SPORTS[s.sport]} · about ${m} min` : SPORTS[s.sport]
}

function StepLine({ step, name }: { step: Step; name?: string | null }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <span className={cn("h-8 w-1 shrink-0 rounded-full", EFFORT_FILL[step.effort])} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium tabular-nums">{amountText(step)}</p>
        <p className="text-xs text-muted-foreground">{[name, EFFORTS[step.effort], step.target].filter(Boolean).join(" · ")}</p>
      </div>
    </div>
  )
}

/** The session written out, with repeated steps kept together. */
export function StepList({ session, className }: { session: Session; className?: string }) {
  return (
    <ol className={cn("grid gap-1", className)}>
      {session.blocks.map((b, i) => (
        <li key={i} className={cn(b.times > 1 && "my-1 rounded-xl bg-muted/50 px-3 pt-2 pb-1")}>
          {b.times > 1 ? <p className="text-xs font-semibold">{b.times} times</p> : null}
          {b.steps.map((s, j) => <StepLine key={j} step={s} name={j ? null : blockName(session, i)} />)}
        </li>
      ))}
    </ol>
  )
}
