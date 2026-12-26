"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, ChevronRight, ExternalLink } from "lucide-react"
import { DayIcon, sessionSummary } from "@/components/conditioning/session-bits"
import { SessionPlayer } from "@/components/conditioning/session-player"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { doneText } from "@/lib/conditioning"
import { estimateMinutes, summariseSets } from "@/lib/exercises/plan"
import type { PlanDay } from "@/lib/exercises/types"
import type { LogEntry, PlayerDay } from "@/lib/workout-types"
import { cn } from "@/lib/utils"
import { PlayerShell, loadPlaying, type SaveLog } from "./player-shell"
import { WorkoutPlayer } from "./workout-player"

type Props = {
  /** The plan's name, shown at the top. */
  title: string
  /** Who it's for or whose it is: "with Dan", or the practice's name on a client's link. */
  subtitle?: string
  days: PlayerDay[]
  /** What was logged last time for each day, by day position. */
  last: Record<number, LogEntry[]>
  initialDay?: number | null
  /** Where what's in progress is kept on this device. */
  storageKey: string
  /** The coach's way out, back to the plan. A client's link has none. */
  exitHref?: string
  /** Saves what they finished. */
  onSave: SaveLog
  /** The clients a coach can save to when they played without one, and the one they played with. */
  clients?: { id: string; name: string }[]
  clientId?: string | null
  /** The practice's colour on a client's link. */
  accent?: string
}

/** A training plan on a client's phone, or the coach's: pick a day, then play its workout or follow its run, ride or swim. */
export function PlanPlayer(props: Props) {
  return <PlayerShell accent={props.accent}>{() => <Player {...props} />}</PlayerShell>
}

const hasSomething = (d: PlayerDay) => Boolean(d.session ? d.session.blocks.length : d.exercises.length)

function Player({ title, subtitle, days, last, initialDay, storageKey, exitHref, onSave, clients = [], clientId = null }: Props) {
  const [day, setDay] = useState<number | null>(() => {
    const s = loadPlaying(storageKey)
    // Only if that day is still the kind it was: the coach may have changed the plan since.
    if (s && days[s.day] && hasSomething(days[s.day]) && Boolean(days[s.day].session) === "going" in s) return s.day
    return initialDay != null && days[initialDay] && hasSomething(days[initialDay]) ? initialDay : null
  })
  const [guide, setGuide] = useState(false)
  // Only workouts can go to those apps.
  const offered = days.some((d) => !d.session) ? PROGRAM_APPS : []
  const d = day === null ? null : days[day]
  if (day === null || !d) {
    return (
      <DayPicker
        title={title} subtitle={subtitle} days={days} last={last} exitHref={exitHref} onPick={setDay} offered={offered} onGuide={() => setGuide(true)}
        guide={offered.length ? <AppGuide open={guide} onOpenChange={setGuide} days={days} offered={offered} /> : null}
      />
    )
  }
  const shared = { last: last[day], storageKey, onSave, clients, clientId, onLeave: () => setDay(null) }
  return d.session ? <SessionPlayer name={d.name} position={day} session={d.session} {...shared} /> : <WorkoutPlayer day={d} {...shared} />
}

/** Apps a client can copy a program into, in order. Hevy joins them once it's ready. */
const PROGRAM_APPS = [
  { value: "strong", label: "Strong" },
] as const
type ProgramApp = (typeof PROGRAM_APPS)[number]["value"]

function DayPicker({ title, subtitle, days, last, exitHref, offered, onPick, onGuide, guide }: {
  offered: readonly { value: ProgramApp; label: string }[]
  title: string
  subtitle?: string
  days: PlayerDay[]
  last: Record<number, LogEntry[]>
  exitHref?: string
  onPick: (i: number) => void
  onGuide: () => void
  guide: React.ReactNode
}) {
  const sessions = days.some((d) => d.session)
  return (
    <div className="flex min-h-dvh flex-1 flex-col md:min-h-0 md:overflow-y-auto">
      <header className="px-4 pt-[max(env(safe-area-inset-top),16px)]">
        {exitHref ? (
          <Button asChild size="sm" variant="ghost" className="-ml-2 text-muted-foreground">
            <Link href={exitHref}><ArrowLeft /> Back to plan</Link>
          </Button>
        ) : null}
        <p className="mt-3 text-sm text-muted-foreground">{subtitle}</p>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{sessions ? "Pick today’s session." : "Pick today’s workout."}</p>
      </header>
      <ol className="grid gap-2.5 px-4 pt-5">
        {days.map((d, i) => {
          const before = last[i]?.[0]?.session
          const minutes = estimateMinutes(asPlanDay(d), new Map(d.exercises.map((x) => [x.exercise.id, x.exercise])))
          return (
            <li key={i} className="overflow-hidden rounded-2xl border border-hairline">
              <button
                type="button"
                onClick={() => onPick(i)}
                disabled={!hasSomething(d)}
                className="flex w-full items-center gap-3 p-3.5 text-left transition-colors hover:bg-muted/40 disabled:opacity-50"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--client-accent)] text-sm font-semibold text-[var(--on-client-accent)]">{sessions ? <DayIcon session={d.session} className="size-5" /> : i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{d.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {d.session ? (d.session.blocks.length ? `${sessionSummary(d.session)}${before ? ` · last time ${doneText(before)}` : ""}` : "Nothing in it yet") : d.exercises.length ? `${d.exercises.length} exercise${d.exercises.length === 1 ? "" : "s"} · about ${minutes} min${last[i] ? " · done before" : ""}` : "No exercises yet"}
                  </span>
                </span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </button>
              {/* On the client's own link only: it adds the day to the phone it's tapped on. */}
              {d.strongUrl && !exitHref && offered.some((a) => a.value === "strong") ? (
                <a href={d.strongUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 border-t border-hairline px-3.5 py-2.5 text-sm font-medium transition-colors hover:bg-muted/40">
                  <img src="/icons/strong.png" alt="" className="size-6 rounded-md" /> <span className="flex-1">Add to Strong</span> <ExternalLink className="size-4 text-muted-foreground" />
                </a>
              ) : null}
            </li>
          )
        })}
      </ol>
      <div className="mt-auto grid gap-2.5 px-4 pt-8 pb-[max(env(safe-area-inset-bottom),20px)]">
        {offered.length ? (
          <button type="button" onClick={onGuide} className="flex w-full items-center gap-3 rounded-2xl bg-muted/50 p-3.5 text-left hover:bg-muted">
            <span className="flex -space-x-1.5">
              {offered.map((a) => <img key={a.value} src={`/icons/${a.value}.png`} alt="" className="size-8 rounded-lg ring-2 ring-background" />)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">Prefer your own app?</span>
              <span className="block text-xs text-muted-foreground">Set {sessions ? "the workouts" : "these workouts"} up in {offered.map((a) => a.label).join(" or ")}</span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </button>
        ) : null}
      </div>
      {guide}
    </div>
  )
}

/** For the time estimate, which works on the builder's day shape. */
const asPlanDay = (d: PlayerDay): PlanDay => ({
  key: String(d.position), name: d.name,
  exercises: d.exercises.map((x) => ({ key: x.key, exerciseId: x.exercise.id, sets: x.sets, restSeconds: x.restSeconds, notes: x.notes, superset: x.superset })),
})

/**
 * Setting the program up in Strong: each exercise by the name it has in that app, so it's quick to
 * find, with its sets. For days without a link of their own: see lib/strong.ts.
 */
function AppGuide({ open, onOpenChange, days, offered }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  days: PlayerDay[]
  offered: readonly { value: ProgramApp; label: string }[]
}) {
  const [app, setApp] = useState<ProgramApp>(offered[0].value)
  const label = offered.find((a) => a.value === app)?.label ?? app
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Use your own app</DialogTitle>
          <DialogDescription>
            In {label}, make a routine for each day and add these exercises. They&rsquo;re named as {label} names them.
          </DialogDescription>
        </DialogHeader>
        {offered.length > 1 ? (
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
            {offered.map((a) => (
              <button
                key={a.value}
                type="button"
                onClick={() => setApp(a.value)}
                aria-pressed={app === a.value}
                className={cn("flex h-9 items-center justify-center gap-2 rounded-lg text-sm font-medium", app === a.value ? "bg-background shadow-sm" : "text-muted-foreground")}
              >
                <img src={`/icons/${a.value}.png`} alt="" className="size-5 rounded" /> {a.label}
              </button>
            ))}
          </div>
        ) : null}
        <div className="grid gap-3">
          {days.filter((d) => !d.session).map((d) => (
            <div key={d.position} className="rounded-xl border border-hairline">
              <p className="border-b border-hairline px-3 py-2 text-sm font-semibold">{d.name}</p>
              <ol className="divide-y divide-hairline">
                {d.exercises.map((x) => {
                  const name = x.exercise.apps[app]
                  return (
                    <li key={x.key} className="px-3 py-2 text-sm">
                      <p className="font-medium">{name ?? x.exercise.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {summariseSets(x.sets, x.exercise.measure)}
                        {name ? "" : ` · not in ${label}'s list, so add it as a custom exercise`}
                      </p>
                    </li>
                  )
                })}
              </ol>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
