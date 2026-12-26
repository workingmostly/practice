"use client"

import { useEffect, useMemo, useRef, useState, useTransition } from "react"
import { ArrowLeft, ArrowRight, Check, Loader2, Pause, Play, Trophy, X } from "lucide-react"
import { toast } from "sonner"
import { SaveTo, loadPlaying, type SaveLog } from "@/components/training/player-shell"
import { Button } from "@/components/ui/button"
import { EFFORTS, FEELS, SPORTS, amountText, doneText, flatten, isTimed, seconds, type DoneSession, type FlatStep, type Session } from "@/lib/conditioning"
import { beep, clock, useWakeLock } from "@/lib/player-tools"
import { catchUp, goTo, inStep, overall, pause, plannedDistance, resume, startSession, type Going } from "@/lib/session-clock"
import type { LogEntry } from "@/lib/workout-types"
import { cn } from "@/lib/utils"
import { EFFORT_FILL, SessionShape, StepList, sessionSummary } from "./session-bits"

type Props = {
  name: string
  position: number
  session: Session
  /** What they logged last time. */
  last?: LogEntry[]
  storageKey: string
  onSave: SaveLog
  clients: { id: string; name: string }[]
  clientId: string | null
  /** Back to the plan's days. */
  onLeave: () => void
}
type Day = Pick<Props, "name" | "session">
export type SavedSession = { day: number; going: Going }

const ACCENT = "bg-[var(--client-accent)] text-[var(--on-client-accent)] hover:bg-[var(--client-accent)]/90"
const SCREEN = "flex min-h-dvh flex-1 flex-col md:min-h-0 md:overflow-y-auto"
const FOOT = "sticky bottom-0 mt-auto border-t border-hairline bg-background/95 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),16px)] backdrop-blur"

/**
 * A run, ride or swim: see what's in it, then either follow it step by step with a timer, or go and do it with a watch and
 * say how it went after.
 */
export function SessionPlayer({ name, position, session, last, storageKey, onSave, clients, clientId, onLeave }: Props) {
  const [going, setGoing] = useState<Going | null>(() => { const s = loadPlaying(storageKey); return s && "going" in s && s.day === position ? s.going : null })
  /** Minutes it took when they followed it here; null when they only say how it went. */
  const [ended, setEnded] = useState<{ startedAt: number; minutes: number | null } | null>(null)
  const day = { name, session }

  useEffect(() => {
    if (going) localStorage.setItem(storageKey, JSON.stringify({ day: position, going } satisfies SavedSession))
  }, [going, position, storageKey])
  const clear = () => { localStorage.removeItem(storageKey); setGoing(null) }

  if (ended) {
    return (
      <HowItWent
        day={day} position={position} ended={ended} onSave={onSave} clients={clients} clientId={clientId}
        onBack={() => setEnded(null)} onClose={() => { clear(); onLeave() }}
      />
    )
  }
  if (going) {
    const finish = (g: Going) => { setEnded({ startedAt: g.startedAt, minutes: Math.max(1, Math.round(overall(g, Date.now()) / 60_000)) }) }
    return <Follow session={session} name={name} going={going} onChange={setGoing} onFinish={finish} onQuit={clear} />
  }
  return <Look day={day} last={last} onBack={onLeave} onStart={() => setGoing(startSession(Date.now()))} onDone={() => setEnded({ startedAt: Date.now(), minutes: null })} />
}

function Look({ day, last, onBack, onStart, onDone }: { day: Day; last?: LogEntry[]; onBack: () => void; onStart: () => void; onDone: () => void }) {
  const before = last?.[0]?.session
  return (
    <div className={SCREEN}>
      <div className="px-4 pt-[max(env(safe-area-inset-top),16px)] pb-6">
        <Button size="sm" variant="ghost" className="-ml-2 text-muted-foreground" onClick={onBack}><ArrowLeft /> All days</Button>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">{day.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{sessionSummary(day.session)}</p>
        <SessionShape session={day.session} className="mt-5 h-20" />
        {day.session.note ? <p className="mt-5 text-sm text-pretty whitespace-pre-line">{day.session.note}</p> : null}
        <StepList session={day.session} className="mt-4" />
        {before ? <p className="mt-5 rounded-xl bg-muted/50 px-3.5 py-3 text-sm"><span className="text-muted-foreground">Last time:</span> {doneText(before)}{before.effort ? `, effort ${before.effort} out of 10` : ""}</p> : null}
      </div>
      <div className={cn(FOOT, "grid gap-2")}>
        <Button size="lg" className={ACCENT} onClick={onStart}><Play /> Start</Button>
        <Button size="lg" variant="outline" onClick={onDone}><Check /> I&rsquo;ve already done it</Button>
      </div>
    </div>
  )
}

/** One step at a time. Timed ones count down and move on by themselves; for a distance, they tap when they've got there. */
function Follow({ name, session, going, onChange, onFinish, onQuit }: { name: string; session: Session; going: Going; onChange: (g: Going) => void; onFinish: (g: Going) => void; onQuit: () => void }) {
  const steps = useMemo(() => flatten(session), [session])
  const [now, setNow] = useState(() => Date.now())
  useWakeLock(true)

  const latest = useRef({ going, onChange, onFinish })
  useEffect(() => { latest.current = { going, onChange, onFinish } })
  useEffect(() => {
    const t = setInterval(() => {
      const { going: g, onChange: change, onFinish: finish } = latest.current
      const at = Date.now()
      setNow(at)
      const next = catchUp(g, steps, at)
      if (next === g) return
      navigator.vibrate?.([120, 80, 120])
      beep()
      if (next.step >= steps.length) finish(g)
      else change(next)
    }, 250)
    return () => clearInterval(t)
  }, [steps])

  const step = steps[Math.min(going.step, steps.length - 1)]
  const next: FlatStep | undefined = steps[going.step + 1]
  const spent = inStep(going, now)
  const timed = isTimed(step)
  const move = (to: number) => { const at = Date.now(); if (to >= steps.length) onFinish(going); else onChange(goTo(going, Math.max(0, to), at)); setNow(at) }
  const paused = going.paused !== null

  return (
    <div className={SCREEN}>
      <header className="flex items-center justify-between gap-3 px-4 pt-[max(env(safe-area-inset-top),16px)]">
        <Button size="icon" variant="ghost" aria-label="Stop" className="-ml-2" onClick={() => { if (confirm("Stop this session? It won’t be saved.")) onQuit() }}><X /></Button>
        <div className="min-w-0 text-center">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="text-xs text-muted-foreground tabular-nums">{clock(overall(going, now))}</p>
        </div>
        <Button size="sm" variant="ghost" className="-mr-2" onClick={() => onFinish(going)}>Finish</Button>
      </header>

      <div className="grid flex-1 place-items-center px-4 py-8 text-center">
        <div>
          <p className="inline-flex items-center gap-2 text-lg font-semibold"><span className={cn("size-3 rounded-full", EFFORT_FILL[step.effort])} />{EFFORTS[step.effort]}</p>
          <p className="mt-2 text-7xl font-semibold tracking-tight tabular-nums">{timed ? clock(seconds(step) * 1000 - spent) : amountText(step)}</p>
          {timed ? null : <p className="mt-2 text-xl text-muted-foreground tabular-nums">{clock(spent)}</p>}
          <p className="mt-5 text-base font-medium">{step.target || FEELS[step.effort]}</p>
          {step.target ? <p className="mt-1 text-sm text-muted-foreground">{FEELS[step.effort]}</p> : null}
          {step.rounds > 1 ? <p className="mt-5 text-sm text-muted-foreground">Repeat {step.round} of {step.rounds}</p> : null}
        </div>
      </div>

      <div className="px-4 pb-4">
        <SessionShape session={session} at={going.step} />
        <p className="mt-3 text-center text-sm text-muted-foreground">{next ? <>Next: {amountText(next)} {EFFORTS[next.effort].toLowerCase()}{next.target ? `, ${next.target}` : ""}</> : "Last one"}</p>
      </div>
      <div className={cn(FOOT, "flex gap-2")}>
        <Button size="lg" variant="outline" aria-label="Previous step" disabled={going.step === 0} onClick={() => move(going.step - 1)}><ArrowLeft /></Button>
        <Button size="lg" variant="outline" className="flex-1" onClick={() => { const at = Date.now(); onChange(paused ? resume(going, at) : pause(going, at)); setNow(at) }}>{paused ? <><Play /> Carry on</> : <><Pause /> Pause</>}</Button>
        <Button size="lg" className={cn("flex-1", ACCENT)} onClick={() => move(going.step + 1)}>{next ? <>Next <ArrowRight /></> : <>Finish <Check /></>}</Button>
      </div>
    </div>
  )
}

const number = (s: string) => { const n = Number.parseFloat(s.replace(",", ".")); return Number.isFinite(n) && n > 0 ? n : null }

function HowItWent({ day, position, ended, onSave, clients, clientId, onBack, onClose }: {
  day: Day; position: number; ended: { startedAt: number; minutes: number | null }; onSave: SaveLog
  clients: { id: string; name: string }[]; clientId: string | null; onBack: () => void; onClose: () => void
}) {
  const planned = plannedDistance(day.session)
  const [minutes, setMinutes] = useState(ended.minutes ? String(ended.minutes) : "")
  const [distance, setDistance] = useState(planned ? String(planned.distance) : "")
  const [unit, setUnit] = useState<DoneSession["unit"]>(planned?.unit ?? (day.session.sport === "swim" || day.session.sport === "row" ? "m" : "km"))
  const [effort, setEffort] = useState<number | null>(null)
  const [note, setNote] = useState("")
  const [who, setWho] = useState<string | null>(clientId)
  const [saved, setSaved] = useState(false)
  const [pending, start] = useTransition()
  const needsClient = !clientId && clients.length > 0

  const save = () => start(async () => {
    const mins = number(minutes), far = number(distance)
    const session: DoneSession = { sport: day.session.sport, minutes: mins && Math.min(1440, Math.round(mins)), distance: far && Math.min(unit === "m" ? 100_000 : 1000, far), unit, effort, note: note.trim() }
    const res = await onSave({
      dayPosition: position, dayName: day.name, startedAt: new Date(ended.minutes ? ended.startedAt : Date.now() - (mins ?? 0) * 60_000).toISOString(),
      entries: [{ exercise_id: null, name: SPORTS[day.session.sport], measure: "distance_duration", sets: [], session }],
    }, who)
    if (res.error) toast.error(res.error)
    else setSaved(true)
  })

  if (saved) {
    return (
      <div className={cn(SCREEN, "items-center justify-center px-5 text-center")}>
        <span className={cn("grid size-16 place-items-center rounded-full", ACCENT)}><Trophy className="size-7" /></span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Saved</h1>
        <p className="text-sm text-muted-foreground">{day.name}</p>
        <Button size="lg" className="mt-8 w-full max-w-xs" onClick={onClose}>Done</Button>
      </div>
    )
  }
  const field = "h-12 w-full rounded-xl border border-input bg-background px-3.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
  return (
    <div className={SCREEN}>
      <div className="grid gap-6 px-4 pt-[max(env(safe-area-inset-top),16px)] pb-8">
        <div>
          <Button size="sm" variant="ghost" className="-ml-2 text-muted-foreground" onClick={onBack}><ArrowLeft /> Back</Button>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight">How did it go?</h1>
          <p className="mt-1 text-sm text-muted-foreground">{day.name}. Fill in what you know.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1.5 text-sm font-medium">Time
            <span className="relative"><input inputMode="decimal" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/[^\d.,]/g, "").slice(0, 6))} className={field} /><span className="absolute inset-y-0 right-3.5 grid place-items-center text-sm font-normal text-muted-foreground">min</span></span>
          </label>
          <div className="grid gap-1.5 text-sm font-medium"><label htmlFor="far">Distance</label>
            <span className="relative"><input id="far" inputMode="decimal" value={distance} onChange={(e) => setDistance(e.target.value.replace(/[^\d.,]/g, "").slice(0, 7))} className={field} />
              <select aria-label="Distance in" value={unit} onChange={(e) => setUnit(e.target.value as DoneSession["unit"])} className="absolute inset-y-0 right-2 bg-transparent text-sm font-normal text-muted-foreground outline-none">
                <option value="km">km</option><option value="m">m</option><option value="mi">miles</option>
              </select>
            </span>
          </div>
        </div>
        <fieldset>
          <legend className="text-sm font-medium">How hard was it?</legend>
          <div className="mt-2 grid grid-cols-10 gap-1">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" aria-pressed={effort === n} aria-label={`${n} out of 10`} onClick={() => setEffort(effort === n ? null : n)} className={cn("h-11 rounded-lg text-sm font-medium tabular-nums", effort === n ? ACCENT : "bg-muted hover:bg-muted/70")}>{n}</button>
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-muted-foreground"><span>Very easy</span><span>As hard as I can</span></div>
        </fieldset>
        <label className="grid gap-1.5 text-sm font-medium">Anything to add?
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} className={cn(field, "h-auto resize-none py-3")} />
        </label>
        {needsClient ? <SaveTo clients={clients} value={who} onChange={setWho} /> : null}
      </div>
      <div className={cn(FOOT, "grid gap-2")}>
        <Button size="lg" className={ACCENT} disabled={pending || (needsClient && !who)} onClick={save}>{pending ? <Loader2 className="animate-spin" /> : <Check />} Save session</Button>
        <Button size="lg" variant="ghost" onClick={() => { if (confirm("Close without saving?")) onClose() }}>Don&rsquo;t save</Button>
      </div>
    </div>
  )
}
