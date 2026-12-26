"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import {
  ArrowLeft, ArrowRight, Check, ChevronRight, CirclePlay, Clock, Link2, Loader2, Minus, Plus, Timer, Trophy, X,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { restLabel, summariseSets, usesReps, usesTime, usesWeight } from "@/lib/exercises/plan"
import { SET_KINDS, type Exercise } from "@/lib/exercises/types"
import { beep, clock, useWakeLock } from "@/lib/player-tools"
import type { DoneSet, LogEntry, PlayerDay, WorkoutLog } from "@/lib/workout-types"
import { cn } from "@/lib/utils"
import { ExerciseTile } from "./exercise-bits"
import { ExerciseGuideDialog, hasGuide } from "./exercise-guide"
import { SaveTo, loadPlaying, type SaveLog } from "./player-shell"

type Props = {
  day: PlayerDay
  /** What was logged last time, to show and prefill. */
  last?: LogEntry[]
  /** Where an in-progress workout is kept on this device, so closing the page doesn't lose it. */
  storageKey: string
  onSave?: SaveLog
  clients: { id: string; name: string }[]
  clientId: string | null
  /** Back to the plan's days. */
  onLeave: () => void
}

export type SavedWorkout = { day: number; current: number; startedAt: number; values: DoneSet[][] }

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

/** Playing a workout in the gym, set by set. Starts straight away, or carries on from where it was left. */
export function WorkoutPlayer({ day: d, last, storageKey, onSave, clients, clientId, onLeave }: Props) {
  const day = d.position
  const [saved] = useState(() => { const s = loadPlaying(storageKey); return s && "values" in s && s.day === day && s.values.length === d.exercises.length ? s : null })
  const [phase, setPhase] = useState<"workout" | "done">("workout")
  const [values, setValues] = useState<DoneSet[][]>(() => saved?.values ?? blankValues(d, last))
  const [current, setCurrent] = useState(saved?.current ?? 0)
  const [startedAt] = useState(() => saved?.startedAt ?? Date.now())
  const [rest, setRest] = useState<{ until: number; total: number } | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [howTo, setHowTo] = useState(false)

  // Keep the workout on this device as it goes.
  useEffect(() => {
    if (phase === "workout") localStorage.setItem(storageKey, JSON.stringify({ day, current, startedAt, values } satisfies SavedWorkout))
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

  useWakeLock(phase === "workout")

  const leave = () => {
    localStorage.removeItem(storageKey)
    onLeave()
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
        onClose={leave}
        onBack={() => setPhase("workout")}
      />
    )
  }

  const pe = d.exercises[current]
  const sets = values[current] ?? []
  const lastEntry = last?.find((e) => e.name === pe?.exercise.name)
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
          onClick={() => { if (!doneCount || confirm("End this workout without finishing? What you've done won't be saved.")) leave() }}
        >
          <X />
        </Button>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-sm font-semibold">{d.name}</p>
          <p className="flex items-center justify-center gap-1 text-xs text-muted-foreground tabular-nums"><Clock className="size-3" /> {clock(now - startedAt)}</p>
        </div>
        <Button size="sm" variant={allDone ? "default" : "ghost"} onClick={() => setPhase("done")} className={cn(allDone && "bg-[var(--client-accent)] text-[var(--on-client-accent)] hover:bg-[var(--client-accent)]/90")}>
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
              <span className="block h-full rounded-full bg-[var(--client-accent)] transition-[width]" style={{ width: `${row.length ? (done / row.length) * 100 : 0}%` }} />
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
              <button type="button" onClick={() => setHowTo(true)} className="-mb-1 flex h-8 items-center gap-1.5 text-sm font-medium text-[var(--client-accent)] hover:underline">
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
                  cx="18" cy="18" r="16" fill="none" stroke="var(--client-accent)" strokeWidth="3" strokeLinecap="round"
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
              <Button size="lg" className="flex-1 bg-[var(--client-accent)] text-[var(--on-client-accent)] hover:bg-[var(--client-accent)]/90" onClick={() => setCurrent(current + 1)}>
                Next <ArrowRight />
              </Button>
            ) : (
              <Button size="lg" className="flex-1 bg-[var(--client-accent)] text-[var(--on-client-accent)] hover:bg-[var(--client-accent)]/90" onClick={() => setPhase("done")}>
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
  const field = "h-11 w-full min-w-0 rounded-xl bg-muted/60 text-center text-base font-medium tabular-nums outline-none placeholder:font-normal placeholder:text-muted-foreground/70 focus:bg-background focus:ring-2 focus:ring-[var(--client-accent)]/40"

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

/** The end: what was done, and saving it to the client's record. */
function Finished({ day, values, startedAt, onSave, clients, clientId, onClose, onBack }: {
  day: PlayerDay
  values: DoneSet[][]
  startedAt: number
  onSave?: SaveLog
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
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-[var(--client-accent)] text-[var(--on-client-accent)]"><Trophy className="size-7" /></span>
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
              <SaveTo clients={clients} value={who} onChange={setWho} />
            ) : null}
            {onSave ? (
              <Button size="lg" disabled={!canSave || pending} onClick={save} className="bg-[var(--client-accent)] text-[var(--on-client-accent)] hover:bg-[var(--client-accent)]/90">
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
