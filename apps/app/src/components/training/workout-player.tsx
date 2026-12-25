"use client"

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react"
import Link from "next/link"
import {
  ArrowLeft, ArrowRight, Check, ChevronRight, CirclePlay, Clock, ExternalLink, Link2, Loader2, Minus, Plus, Timer, Trophy, X,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { estimateMinutes, restLabel, summariseSets, usesReps, usesTime, usesWeight } from "@/lib/exercises/plan"
import { SET_KINDS, type Exercise, type PlanDay } from "@/lib/exercises/types"
import type { DoneSet, LogEntry, PlayerDay, WorkoutLog } from "@/lib/workout-types"
import { cn } from "@/lib/utils"
import { ExerciseTile } from "./exercise-bits"
import { ExerciseGuideDialog, hasGuide } from "./exercise-guide"

type Props = {
  /** The program's name, shown at the top. */
  title: string
  /** Who it's for or whose it is: "with Dan", or the practice's name on a client's link. */
  subtitle?: string
  days: PlayerDay[]
  /** What was logged last time for each day, by day position, to show and prefill. */
  last: Record<number, LogEntry[]>
  initialDay?: number | null
  /** Where an in-progress workout is kept on this device, so closing the page doesn't lose it. */
  storageKey: string
  /** The coach's way out, back to the program. A client's link has none. */
  exitHref?: string
  /** Saves the finished workout; without it the player is follow-along only. */
  onSave?: (log: WorkoutLog, clientId: string | null) => Promise<{ error?: string }>
  /** The clients a coach can save to when they played without one, and the one they played with. */
  clients?: { id: string; name: string }[]
  clientId?: string | null
  /** The practice's colour on a client's link. */
  accent?: string
}

/** Apps a client can copy a program into, in order. Hevy joins them once it's ready. */
const PROGRAM_APPS = [
  { value: "strong", label: "Strong" },
] as const
type ProgramApp = (typeof PROGRAM_APPS)[number]["value"]

type Saved = { day: number; current: number; startedAt: number; values: DoneSet[][] }

const isClient = () => true
const subscribeNoop = () => () => {}

/**
 * The workout player. Mounts only in the browser: an in-progress workout lives in localStorage, and reading it
 * while the page first renders would make the server's HTML and the browser's disagree.
 */
export function WorkoutPlayer(props: Props) {
  const ready = useSyncExternalStore(subscribeNoop, isClient, () => false)
  return (
    <div
      className="flex min-h-dvh flex-col bg-sidebar md:items-center md:py-6"
      style={{ "--player-accent": props.accent ?? "#111111" } as React.CSSProperties}
    >
      <div className="flex w-full flex-1 flex-col bg-background md:h-[min(860px,calc(100dvh-3rem))] md:max-w-md md:flex-none md:overflow-hidden md:rounded-[28px] md:shadow-pane">
        {ready ? <Player {...props} /> : <div className="flex-1" />}
      </div>
    </div>
  )
}

const load = (key: string): Saved | null => {
  try {
    const s = JSON.parse(localStorage.getItem(key) ?? "null") as Saved | null
    // A workout left more than 12 hours ago is over.
    return s && Date.now() - s.startedAt < 12 * 3600 * 1000 ? s : null
  } catch {
    return null
  }
}

/** The sets to fill in for a day: weights from the plan, or what was lifted last time. */
function blankValues(day: PlayerDay, last: LogEntry[] | undefined): DoneSet[][] {
  return day.exercises.map((pe, i) => {
    const before = last?.[i]?.name === pe.exercise.name ? last[i] : last?.find((e) => e.name === pe.exercise.name)
    return pe.sets.map((s, j) => ({
      kind: s.kind,
      reps: "",
      weight: s.weight || before?.sets[j]?.weight || "",
      time: s.time,
      done: false,
    }))
  })
}

const firstNumber = (s: string) => s.match(/\d+(?:\.\d+)?/)?.[0] ?? ""
const pretty = (s: string) => s.replace(/-/g, "–")
const clock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, "0")
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`
}

function Player({ title, subtitle, days, last, initialDay, storageKey, exitHref, onSave, clients = [], clientId = null }: Props) {
  const offered = PROGRAM_APPS
  const saved = useMemo(() => load(storageKey), [storageKey])
  const startDay = saved?.day ?? (initialDay != null && days[initialDay] ? initialDay : null)
  const [day, setDay] = useState<number | null>(startDay)
  const [phase, setPhase] = useState<"pick" | "workout" | "done">(startDay === null ? "pick" : "workout")
  const [values, setValues] = useState<DoneSet[][]>(() => saved?.values ?? (startDay !== null ? blankValues(days[startDay], last[startDay]) : []))
  const [current, setCurrent] = useState(saved?.current ?? 0)
  const [startedAt, setStartedAt] = useState(() => saved?.startedAt ?? Date.now())
  const [rest, setRest] = useState<{ until: number; total: number } | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [guide, setGuide] = useState(false)
  const [howTo, setHowTo] = useState(false)

  const d = day !== null ? days[day] : null

  // Keep the workout on this device as it goes.
  useEffect(() => {
    if (phase === "workout" && day !== null) localStorage.setItem(storageKey, JSON.stringify({ day, current, startedAt, values } satisfies Saved))
  }, [phase, day, current, startedAt, values, storageKey])

  // The clock, and the end of a rest: a buzz and a beep.
  useEffect(() => {
    if (phase !== "workout") return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [phase])
  const restLeft = rest ? rest.until - now : 0
  const restEnded = useRef(false)
  useEffect(() => {
    if (!rest) { restEnded.current = false; return }
    if (restLeft <= 0 && !restEnded.current) {
      restEnded.current = true
      navigator.vibrate?.([120, 80, 120])
      beep()
      const t = setTimeout(() => setRest(null), 1200)
      return () => clearTimeout(t)
    }
  }, [rest, restLeft])

  // Keep the screen on while training.
  useEffect(() => {
    if (phase !== "workout" || !("wakeLock" in navigator)) return
    let lock: WakeLockSentinel | null = null
    const take = () => navigator.wakeLock.request("screen").then((l) => { lock = l }).catch(() => {})
    take()
    const again = () => { if (document.visibilityState === "visible") take() }
    document.addEventListener("visibilitychange", again)
    return () => { document.removeEventListener("visibilitychange", again); lock?.release().catch(() => {}) }
  }, [phase])

  const begin = (i: number) => {
    setDay(i)
    setValues(blankValues(days[i], last[i]))
    setCurrent(0)
    setStartedAt(Date.now())
    setRest(null)
    setPhase("workout")
  }
  const quit = () => {
    localStorage.removeItem(storageKey)
    setRest(null)
    setPhase("pick")
  }

  if (phase === "pick" || !d) {
    return (
      <DayPicker
        title={title}
        subtitle={subtitle}
        days={days}
        last={last}
        exitHref={exitHref}
        onPick={begin}
        offered={offered}
        onGuide={() => setGuide(true)}
        guide={offered.length ? <AppGuide open={guide} onOpenChange={setGuide} days={days} offered={offered} /> : null}
      />
    )
  }

  if (phase === "done") {
    return (
      <Finished
        day={d}
        values={values}
        startedAt={startedAt}
        onSave={onSave}
        clients={clients}
        clientId={clientId}
        onClose={() => { localStorage.removeItem(storageKey); setPhase("pick") }}
        onBack={() => setPhase("workout")}
      />
    )
  }

  const pe = d.exercises[current]
  const sets = values[current] ?? []
  const lastEntry = last[day!]?.find((e) => e.name === pe?.exercise.name)
  const doneCount = values.flat().filter((s) => s.done).length
  const total = values.flat().length

  // The run of exercises in the same superset as i, in order.
  const group = (i: number) => {
    const id = d.exercises[i]?.superset
    if (!id) return [i]
    let a = i, b = i
    while (a > 0 && d.exercises[a - 1].superset === id) a--
    while (b < d.exercises.length - 1 && d.exercises[b + 1].superset === id) b++
    return Array.from({ length: b - a + 1 }, (_, k) => a + k)
  }

  const edit = (setIndex: number, patch: Partial<DoneSet>) =>
    setValues((v) => v.map((row, i) => (i === current ? row.map((s, j) => (j === setIndex ? { ...s, ...patch } : s)) : row)))

  /**
   * Ticking a set: fill in the target if nothing was typed, then move on the way a coach would. In a
   * superset, straight to the next exercise in it; after the last one, rest and go round again. Otherwise
   * rest, and once every set is done, show the next exercise while resting.
   */
  const tick = (setIndex: number) => {
    const s = sets[setIndex]
    if (s.done) { edit(setIndex, { done: false }); return }
    const plan = pe.sets[setIndex]
    const filled: Partial<DoneSet> = { done: true }
    if (usesReps(pe.exercise.measure) && !s.reps) filled.reps = firstNumber(plan?.reps ?? "")
    if (usesWeight(pe.exercise.measure) && !s.weight) filled.weight = firstNumber(plan?.weight ?? "")
    if (usesTime(pe.exercise.measure) && !s.time) filled.time = plan?.time ?? ""
    const next = values.map((row, i) => (i === current ? row.map((x, j) => (j === setIndex ? { ...x, ...filled } : x)) : row))
    setValues(next)
    const open = (i: number) => (next[i] ?? []).some((x) => !x.done)

    const g = group(current)
    if (g.length > 1) {
      const after = g.slice(g.indexOf(current) + 1).find(open)
      if (after !== undefined) { setCurrent(after); return }
      startRest(d.exercises[g[g.length - 1]].restSeconds)
      const again = g.find(open)
      if (again !== undefined) setCurrent(again)
      else moveOn(g[g.length - 1], next)
      return
    }
    startRest(pe.restSeconds)
    if (!open(current)) moveOn(current, next)
  }
  const moveOn = (from: number, v: DoneSet[][]) => {
    const later = d.exercises.findIndex((_, i) => i > from && (v[i] ?? []).some((x) => !x.done))
    const any = later >= 0 ? later : d.exercises.findIndex((_, i) => (v[i] ?? []).some((x) => !x.done))
    if (any >= 0) setCurrent(any)
  }
  const startRest = (seconds: number | null) => {
    if (!seconds) return
    setNow(Date.now())
    setRest({ until: Date.now() + seconds * 1000, total: seconds })
  }

  const addSet = () => setValues((v) => v.map((row, i) => (i === current ? [...row, { ...(row[row.length - 1] ?? { kind: "working", reps: "", weight: "", time: "" }), done: false }] : row)))
  const allDone = doneCount === total && total > 0

  return (
    <div className="relative flex min-h-dvh flex-1 flex-col md:min-h-0">
      {/* Top: the way out, the day, the clock */}
      <header className="flex items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),12px)] pb-2">
        <Button
          size="icon"
          variant="ghost"
          aria-label="End workout"
          onClick={() => { if (!doneCount || confirm("End this workout without finishing? What you've done won't be saved.")) quit() }}
        >
          <X />
        </Button>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-sm font-semibold">{d.name}</p>
          <p className="flex items-center justify-center gap-1 text-xs text-muted-foreground tabular-nums"><Clock className="size-3" /> {clock(now - startedAt)}</p>
        </div>
        <Button size="sm" variant={allDone ? "default" : "ghost"} onClick={() => setPhase("done")} className={cn(allDone && "bg-[var(--player-accent)] text-white hover:bg-[var(--player-accent)]/90")}>
          Finish
        </Button>
      </header>

      {/* Progress: one segment per exercise */}
      <div className="flex gap-1 px-4" aria-label={`${doneCount} of ${total} sets done`}>
        {d.exercises.map((x, i) => {
          const row = values[i] ?? []
          const done = row.filter((s) => s.done).length
          return (
            <button
              key={x.key}
              type="button"
              onClick={() => setCurrent(i)}
              aria-label={`${x.exercise.name}, ${done} of ${row.length} sets`}
              className={cn("h-1.5 flex-1 overflow-hidden rounded-full bg-muted", i === current && "ring-2 ring-foreground/15 ring-offset-1 ring-offset-background")}
            >
              <span className="block h-full rounded-full bg-[var(--player-accent)] transition-[width]" style={{ width: `${row.length ? (done / row.length) * 100 : 0}%` }} />
            </button>
          )
        })}
      </div>

      {/* The exercise */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-5 pb-40">
        {pe.superset ? (
          <p className="mb-2 flex items-center gap-1 text-xs font-semibold text-muted-foreground">
            <Link2 className="size-3.5" /> Superset · {group(current).map((i) => d.exercises[i].exercise.name).join(" + ")}
          </p>
        ) : null}
        <div className="flex items-start gap-3">
          {hasGuide(pe.exercise, pe.guide) ? (
            <button type="button" onClick={() => setHowTo(true)} aria-label={`How to do ${pe.exercise.name}`} className="shrink-0 rounded-2xl">
              <ExerciseTile exercise={pe.exercise} className="size-16 rounded-2xl text-base" />
            </button>
          ) : <ExerciseTile exercise={pe.exercise} className="size-16 rounded-2xl text-base" />}
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">Exercise {current + 1} of {d.exercises.length}</p>
            <h1 className="text-xl leading-tight font-semibold tracking-tight">{pe.exercise.name}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {summariseSets(pe.sets, pe.exercise.measure)}{pe.restSeconds ? ` · rest ${restLabel(pe.restSeconds)}` : ""}
            </p>
            {hasGuide(pe.exercise, pe.guide) ? (
              <button type="button" onClick={() => setHowTo(true)} className="-mb-1 flex h-8 items-center gap-1.5 text-sm font-medium text-[var(--player-accent)] hover:underline">
                <CirclePlay className="size-4" /> How to do it
              </button>
            ) : null}
          </div>
        </div>
        <ExerciseGuideDialog open={howTo} onOpenChange={setHowTo} exercise={pe.exercise} guide={pe.guide} />
        {pe.notes ? <p className="mt-3 rounded-xl bg-muted/60 px-3 py-2 text-sm">{pe.notes}</p> : null}

        <SetTable
          exercise={pe.exercise}
          plan={pe.sets}
          sets={sets}
          last={lastEntry}
          onEdit={edit}
          onTick={tick}
        />
        <button type="button" onClick={addSet} className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground">
          <Plus className="size-4" /> Add a set
        </button>

        {/* What's after this */}
        {d.exercises[current + 1] ? (
          <button type="button" onClick={() => setCurrent(current + 1)} className="mt-6 flex w-full items-center gap-3 rounded-2xl border border-hairline p-3 text-left">
            <ExerciseTile exercise={d.exercises[current + 1].exercise} className="size-10" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">Next</p>
              <p className="truncate text-sm font-medium">{d.exercises[current + 1].exercise.name}</p>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" />
          </button>
        ) : null}
      </div>

      {/* Bottom: rest timer, or moving between exercises */}
      <div className="absolute inset-x-0 bottom-0 border-t border-hairline bg-background/95 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),16px)] backdrop-blur">
        {rest ? (
          <div className="flex items-center gap-3">
            <div className="relative grid size-14 shrink-0 place-items-center">
              <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
                <circle cx="18" cy="18" r="16" fill="none" className="stroke-muted" strokeWidth="3" />
                <circle
                  cx="18" cy="18" r="16" fill="none" stroke="var(--player-accent)" strokeWidth="3" strokeLinecap="round"
                  strokeDasharray={100.5} strokeDashoffset={100.5 * (1 - Math.max(0, restLeft) / (rest.total * 1000))}
                />
              </svg>
              <Timer className="size-4 text-muted-foreground" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">{restLeft > 0 ? "Rest" : "Go"}</p>
              <p className="text-2xl font-semibold tabular-nums">{clock(restLeft)}</p>
            </div>
            <Button size="icon" variant="outline" aria-label="15 seconds less" onClick={() => setRest((r) => r && { ...r, until: r.until - 15000 })}><Minus /></Button>
            <Button size="icon" variant="outline" aria-label="15 seconds more" onClick={() => setRest((r) => r && { ...r, until: r.until + 15000, total: r.total + 15 })}><Plus /></Button>
            <Button variant="secondary" onClick={() => setRest(null)}>Skip</Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="lg" className="flex-1" disabled={current === 0} onClick={() => setCurrent(current - 1)}>
              <ArrowLeft /> Back
            </Button>
            {current < d.exercises.length - 1 ? (
              <Button size="lg" className="flex-1 bg-[var(--player-accent)] text-white hover:bg-[var(--player-accent)]/90" onClick={() => setCurrent(current + 1)}>
                Next <ArrowRight />
              </Button>
            ) : (
              <Button size="lg" className="flex-1 bg-[var(--player-accent)] text-white hover:bg-[var(--player-accent)]/90" onClick={() => setPhase("done")}>
                Finish <Check />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

/** The sets of one exercise: what was done last time, then weight and reps (or time) to fill in, and a tick. */
function SetTable({ exercise, plan, sets, last, onEdit, onTick }: {
  exercise: Exercise
  plan: PlayerDay["exercises"][number]["sets"]
  sets: DoneSet[]
  last?: LogEntry
  onEdit: (i: number, patch: Partial<DoneSet>) => void
  onTick: (i: number) => void
}) {
  const m = exercise.measure
  const weight = usesWeight(m)
  const reps = usesReps(m)
  const time = usesTime(m)
  const cols = cn("grid items-center gap-2", weight && (reps || time) ? "grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_44px]" : "grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_44px]")
  const before = (i: number) => {
    const s = last?.sets[i]
    if (!s?.done) return "–"
    return [weight && s.weight ? `${s.weight} kg` : null, reps && s.reps ? `× ${s.reps}` : null, time && s.time ? s.time : null].filter(Boolean).join(" ") || "–"
  }
  const field = "h-11 w-full min-w-0 rounded-xl bg-muted/60 text-center text-base font-medium tabular-nums outline-none placeholder:font-normal placeholder:text-muted-foreground/70 focus:bg-background focus:ring-2 focus:ring-[var(--player-accent)]/40"

  return (
    <div className="mt-5">
      <div className={cn(cols, "px-1 pb-1.5 text-[11px] font-medium text-muted-foreground")}>
        <span>Set</span>
        <span>Last time</span>
        {weight ? <span className="text-center">kg</span> : null}
        {reps ? <span className="text-center">Reps</span> : time ? <span className="text-center">Time</span> : null}
        <span />
      </div>
      <ol className="grid gap-1.5">
        {sets.map((s, i) => {
          const p = plan[i]
          const kind = SET_KINDS[s.kind]
          return (
            <li key={i} className={cn(cols, "rounded-2xl p-1 transition-colors", s.done && "bg-emerald-50 dark:bg-emerald-950/40")}>
              <span className={cn("grid size-7 place-items-center rounded-lg text-xs font-semibold", kind.short ? "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" : "text-muted-foreground")}>
                {kind.short || i + 1 - sets.slice(0, i).filter((x) => SET_KINDS[x.kind].short).length}
              </span>
              <span className="truncate text-xs text-muted-foreground">{before(i)}</span>
              {weight ? (
                <input
                  aria-label={`Set ${i + 1} weight in kg`}
                  inputMode="decimal"
                  value={s.weight}
                  placeholder={p?.weight || "kg"}
                  onChange={(e) => onEdit(i, { weight: e.target.value.replace(/[^\d.,]/g, "").replace(",", ".").slice(0, 6) })}
                  className={field}
                />
              ) : null}
              {reps ? (
                <input
                  aria-label={`Set ${i + 1} reps`}
                  inputMode="numeric"
                  value={s.reps}
                  placeholder={p?.reps ? pretty(p.reps) : "Reps"}
                  onChange={(e) => onEdit(i, { reps: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                  className={field}
                />
              ) : time ? (
                <input
                  aria-label={`Set ${i + 1} time`}
                  value={s.time}
                  placeholder={p?.time || "Time"}
                  onChange={(e) => onEdit(i, { time: e.target.value.slice(0, 12) })}
                  className={field}
                />
              ) : null}
              <button
                type="button"
                onClick={() => onTick(i)}
                aria-label={s.done ? `Set ${i + 1} done. Undo` : `Done set ${i + 1}`}
                aria-pressed={s.done}
                className={cn(
                  "grid size-11 place-items-center rounded-xl transition-colors",
                  s.done ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                )}
              >
                <Check className="size-5" />
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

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
        <p className="mt-1 text-sm text-muted-foreground">Pick today&rsquo;s workout.</p>
      </header>
      <ol className="grid gap-2.5 px-4 pt-5">
        {days.map((d, i) => {
          const minutes = estimateMinutes(asPlanDay(d), new Map(d.exercises.map((x) => [x.exercise.id, x.exercise])))
          return (
            <li key={i} className="overflow-hidden rounded-2xl border border-hairline">
              <button
                type="button"
                onClick={() => onPick(i)}
                disabled={!d.exercises.length}
                className="flex w-full items-center gap-3 p-3.5 text-left transition-colors hover:bg-muted/40 disabled:opacity-50"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--player-accent)] text-sm font-semibold text-white">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{d.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {d.exercises.length ? `${d.exercises.length} exercise${d.exercises.length === 1 ? "" : "s"} · about ${minutes} min${last[i] ? " · done before" : ""}` : "No exercises yet"}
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
      <div className="mt-auto px-4 pt-8 pb-[max(env(safe-area-inset-bottom),20px)]">
        {offered.length ? (
          <button type="button" onClick={onGuide} className="flex w-full items-center gap-3 rounded-2xl bg-muted/50 p-3.5 text-left hover:bg-muted">
            <span className="flex -space-x-1.5">
              {offered.map((a) => <img key={a.value} src={`/icons/${a.value}.png`} alt="" className="size-8 rounded-lg ring-2 ring-background" />)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">Prefer your own app?</span>
              <span className="block text-xs text-muted-foreground">Set these workouts up in {offered.map((a) => a.label).join(" or ")}</span>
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
          {days.map((d) => (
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

/** The end: what was done, and saving it to the client's record. */
function Finished({ day, values, startedAt, onSave, clients, clientId, onClose, onBack }: {
  day: PlayerDay
  values: DoneSet[][]
  startedAt: number
  onSave?: Props["onSave"]
  clients: { id: string; name: string }[]
  clientId: string | null
  onClose: () => void
  onBack: () => void
}) {
  const [who, setWho] = useState<string | null>(clientId)
  const [savedOk, setSavedOk] = useState(false)
  const [pending, start] = useTransition()
  const [endedAt] = useState(() => Date.now())
  const done = values.flat().filter((s) => s.done)
  const volume = day.exercises.reduce((sum, x, i) => sum + (usesWeight(x.exercise.measure) && usesReps(x.exercise.measure)
    ? (values[i] ?? []).filter((s) => s.done).reduce((n, s) => n + (Number(s.weight) || 0) * (Number(s.reps) || 0), 0)
    : 0), 0)
  const needsClient = Boolean(onSave) && !clientId && clients.length > 0
  const canSave = Boolean(onSave) && (clientId !== null || who !== null || !clients.length) && done.length > 0

  const save = () => start(async () => {
    const log: WorkoutLog = {
      dayPosition: day.position,
      dayName: day.name,
      startedAt: new Date(startedAt).toISOString(),
      entries: day.exercises.map((x, i) => ({
        exercise_id: x.exercise.custom ? null : x.exercise.id,
        name: x.exercise.name,
        measure: x.exercise.measure,
        sets: values[i] ?? [],
      })),
    }
    const res = await onSave!(log, who)
    if (res.error) toast.error(res.error)
    else setSavedOk(true)
  })

  return (
    <div className="flex min-h-dvh flex-1 flex-col px-5 pt-[max(env(safe-area-inset-top),24px)] pb-[max(env(safe-area-inset-bottom),20px)] md:min-h-0 md:overflow-y-auto">
      <div className="mt-8 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-[var(--player-accent)] text-white"><Trophy className="size-7" /></span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">{savedOk ? "Saved" : "Workout done"}</h1>
        <p className="text-sm text-muted-foreground">{day.name}</p>
      </div>
      <dl className="mt-8 grid grid-cols-3 gap-2 text-center">
        {[
          ["Time", clock(endedAt - startedAt)],
          ["Sets", String(done.length)],
          ["Volume", volume ? `${Math.round(volume).toLocaleString("en-GB")} kg` : "–"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-muted/60 py-3">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="text-lg font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>

      <ul className="mt-6 grid gap-1.5">
        {day.exercises.map((x, i) => {
          const sets = (values[i] ?? []).filter((s) => s.done)
          return (
            <li key={x.key} className="flex items-center justify-between gap-3 text-sm">
              <span className="truncate">{x.exercise.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {sets.length ? sets.map((s) => (usesReps(x.exercise.measure) ? `${s.weight ? `${s.weight}×` : ""}${s.reps || "?"}` : s.time || "✓")).join(", ") : "Skipped"}
              </span>
            </li>
          )
        })}
      </ul>

      <div className="mt-auto grid gap-2 pt-8">
        {savedOk ? (
          <Button size="lg" onClick={onClose}>Done</Button>
        ) : (
          <>
            {needsClient ? (
              <label className="grid gap-1.5 text-sm">
                <span className="text-muted-foreground">Save to</span>
                <select
                  value={who ?? ""}
                  onChange={(e) => setWho(e.target.value || null)}
                  className="h-11 rounded-xl border border-input bg-background px-3"
                >
                  <option value="">Choose a client</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
            ) : null}
            {onSave ? (
              <Button size="lg" disabled={!canSave || pending} onClick={save} className="bg-[var(--player-accent)] text-white hover:bg-[var(--player-accent)]/90">
                {pending ? <Loader2 className="animate-spin" /> : <Check />} Save workout
              </Button>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="lg" onClick={onBack}><ArrowLeft /> Keep going</Button>
              <Button variant="ghost" size="lg" onClick={() => { if (!onSave || confirm("Close without saving?")) onClose() }}>
                {onSave ? "Don't save" : "Close"}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

/** A short, soft beep for the end of a rest. */
function beep() {
  try {
    const ctx = new AudioContext()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = 880
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.4)
    o.onended = () => ctx.close()
  } catch {
    // No sound where audio isn't allowed; the buzz and the screen still say it.
  }
}
