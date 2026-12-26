"use client"

import { Fragment, useMemo, useState } from "react"
import {
  ArrowDown, ArrowUp, CirclePlay, Clock, Copy, GripVertical, Link2, Link2Off, MoreHorizontal, Plus, Replace, StickyNote, Trash2, X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  blankSet, estimateMinutes, muscleVolume, newPlanExercise, REST_OPTIONS, restLabel, supersetLetters, uid, usesReps, usesTime, usesWeight,
} from "@/lib/exercises/plan"
import { EQUIPMENT, MUSCLES, SET_KINDS, type Exercise, type ExerciseGuide, type PlanDay, type PlanExercise, type SetKind } from "@/lib/exercises/types"
import { cn } from "@/lib/utils"
import { SessionBuilder, SessionPreview } from "@/components/conditioning/session-builder"
import { DayIcon } from "@/components/conditioning/session-bits"
import { blankSession, sessionMinutes } from "@/lib/conditioning"
import { ClientPreview } from "./client-preview"
import { exerciseGuide } from "@/app/(app)/training/actions"
import { ExerciseGuideDialog, hasGuide } from "./exercise-guide"
import { AppMarks, ExerciseTile, MuscleChip, muscleTint } from "./exercise-bits"
import { ExercisePicker } from "./exercise-picker"
import { StrongLink } from "./strong-link"

const KIND_ORDER: SetKind[] = ["working", "warmup", "drop", "failure"]

/** Drops superset groups that no longer have two exercises next to each other. */
function tidySupersets(day: PlanDay) {
  day.exercises.forEach((pe, i) => {
    if (!pe.superset) return
    const prev = day.exercises[i - 1]?.superset === pe.superset
    const next = day.exercises[i + 1]?.superset === pe.superset
    if (!prev && !next) pe.superset = null
  })
  return day
}

/**
 * Builds a plan's days set by set. Controlled: the page holds the days, so it can save them.
 * `aside` sits at the top of the right-hand column (clients on the plan, say), above the client view.
 */
export function TrainingBuilder({
  library, days, onDaysChange, onCreateCustom, aside, strong, kinds, after,
}: {
  library: Exercise[]
  days: PlanDay[]
  onDaysChange: (days: PlanDay[]) => void
  onCreateCustom: (name: string) => Exercise
  aside?: React.ReactNode
  /** Whether the practice's clients use Strong, so days can be sent there. */
  strong: boolean
  /** What a new day can be: a workout, a run or ride, or either. */
  kinds: { strength: boolean; conditioning: boolean }
  /** Under the day. */
  after?: React.ReactNode
}) {
  const byId = useMemo(() => new Map(library.map((e) => [e.id, e])), [library])
  const setDays = (next: PlanDay[] | ((d: PlanDay[]) => PlanDay[])) => onDaysChange(typeof next === "function" ? next(days) : next)
  const [active, setActive] = useState(0)
  const [picker, setPicker] = useState<{ replace?: string } | null>(null)
  const [dragging, setDragging] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const day = days[Math.min(active, days.length - 1)]

  const editDay = (fn: (d: PlanDay) => void) =>
    setDays((all) => all.map((d, i) => {
      if (i !== active) return d
      const copy = structuredClone(d)
      fn(copy)
      return tidySupersets(copy)
    }))
  const editEx = (key: string, fn: (pe: PlanExercise) => void) =>
    editDay((d) => { const pe = d.exercises.find((x) => x.key === key); if (pe) fn(pe) })
  const move = (from: number, to: number) => editDay((d) => {
    if (to < 0 || to >= d.exercises.length || from === to) return
    const [x] = d.exercises.splice(from, 1)
    d.exercises.splice(to, 0, x)
  })

  const session = day.session ?? null
  const both = kinds.strength && kinds.conditioning
  const empty = !day.exercises.length && !session?.blocks.length
  const minutes = estimateMinutes(day, byId)
  const volume = muscleVolume(day, byId)
  const totalSets = day.exercises.reduce((n, pe) => n + pe.sets.filter((s) => s.kind !== "warmup").length, 0)
  const letters = supersetLetters(day)

  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">
        {/* Days */}
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Days">
          {days.map((d, i) => (
            <button
              key={d.key}
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              className={cn(
                "flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors",
                i === active ? "border-foreground bg-foreground text-background" : "border-hairline bg-background hover:border-foreground/30",
              )}
            >
              <span className={cn("tabular-nums", i === active ? "text-background/60" : "text-muted-foreground")}>{i + 1}</span>
              {d.name || `Day ${i + 1}`}
              {both ? <DayIcon session={d.session} className={cn("size-3.5", i === active ? "text-background/60" : "text-muted-foreground")} /> : null}
            </button>
          ))}
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0 rounded-full"
            disabled={days.length >= 14}
            onClick={() => { setDays((all) => [...all, { key: uid(), name: `Day ${all.length + 1}`, exercises: [], session: (kinds.conditioning && session) || !kinds.strength ? blankSession(session?.sport) : null }]); setActive(days.length) }}
          >
            <Plus /> Day
          </Button>
        </div>

        {/* Day header */}
        <div className="mt-5 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <input
              value={day.name}
              onChange={(e) => editDay((d) => { d.name = e.target.value })}
              aria-label="Day name"
              placeholder={`Day ${active + 1}`}
              className="w-full rounded-md bg-transparent text-xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground/60 focus:bg-muted/50"
            />
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {session ? (sessionMinutes(session) ? <span className="inline-flex items-center gap-1"><Clock className="size-3.5" /> about {sessionMinutes(session)} min</span> : <span>No steps yet</span>) : (
                <>
                  <span>{day.exercises.length} exercise{day.exercises.length === 1 ? "" : "s"}</span>
                  <span>{totalSets} working set{totalSets === 1 ? "" : "s"}</span>
                  {day.exercises.length ? <span className="inline-flex items-center gap-1"><Clock className="size-3.5" /> about {minutes} min</span> : null}
                </>
              )}
            </p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="Day options"><MoreHorizontal /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => { setDays((all) => { const c = [...all]; c.splice(active + 1, 0, { ...structuredClone(day), key: uid(), name: `${day.name} (copy)` }); return c }); setActive(active + 1) }}>
                <Copy /> Duplicate day
              </DropdownMenuItem>
              <DropdownMenuItem disabled={active === 0} onSelect={() => { setDays((all) => { const c = [...all]; [c[active - 1], c[active]] = [c[active], c[active - 1]]; return c }); setActive(active - 1) }}>
                <ArrowUp className="-rotate-90" /> Move earlier
              </DropdownMenuItem>
              <DropdownMenuItem disabled={active === days.length - 1} onSelect={() => { setDays((all) => { const c = [...all]; [c[active + 1], c[active]] = [c[active], c[active + 1]]; return c }); setActive(active + 1) }}>
                <ArrowDown className="-rotate-90" /> Move later
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" disabled={days.length === 1} onSelect={() => { setDays((all) => all.filter((_, i) => i !== active)); setActive(Math.max(0, active - 1)) }}>
                <Trash2 /> Delete day
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* What kind of day it is, until there's something in it. */}
        {both && empty ? (
          <div role="radiogroup" aria-label="Kind of day" className="mt-5 grid grid-cols-2 gap-2">
            {([[null, "Strength", "Exercises, sets and reps"], [blankSession(), "Conditioning", "A run, ride, swim or row"]] as const).map(([s, label, hint]) => {
              const on = Boolean(session) === Boolean(s)
              return (
                <button
                  key={label} type="button" role="radio" aria-checked={on} onClick={() => { if (!on) editDay((d) => { d.session = s && structuredClone(s) }) }}
                  className={cn("flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors", on ? "border-foreground" : "border-hairline hover:border-foreground/30")}
                >
                  <DayIcon session={s} className={cn("size-4 shrink-0", !on && "text-muted-foreground")} />
                  <span className="min-w-0"><span className="block text-sm font-medium">{label}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
                </button>
              )
            })}
          </div>
        ) : null}

        {session ? <div className="mt-5"><SessionBuilder key={day.key} session={session} onChange={(s) => editDay((d) => { d.session = s })} /></div> : <>
        {/* What the day works */}
        {volume.length ? (
          <div className="mt-4">
            <div className="flex h-1.5 overflow-hidden rounded-full bg-muted">
              {volume.map(([m, n]) => (
                <span key={m} className={cn("h-full border-r-2 border-background last:border-r-0", muscleTint(m).split(" ")[0])} style={{ flexGrow: n }} title={`${MUSCLES[m]}: ${n} sets`} />
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {volume.slice(0, 7).map(([m, n]) => (
                <span key={m} className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <MuscleChip muscle={m} /> <span className="tabular-nums">{Math.round(n)}</span>
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {/* Exercises */}
        <ol className="mt-6 grid grid-cols-1 gap-3">
          {day.exercises.map((pe, i) => {
            const ex = byId.get(pe.exerciseId)
            if (!ex) return null
            const prevSame = pe.superset && day.exercises[i - 1]?.superset === pe.superset
            const nextSame = pe.superset && day.exercises[i + 1]?.superset === pe.superset
            return (
              <Fragment key={pe.key}>
                {pe.superset && !prevSame ? (
                  <li aria-hidden className="-mb-1 flex items-center gap-2 pl-1 text-xs font-semibold text-muted-foreground">
                    <Link2 className="size-3.5" /> Superset {letters.get(pe.superset)}
                    <span className="font-normal">· back to back, then rest</span>
                  </li>
                ) : null}
                <li
                  onDragOver={(e) => { if (dragging !== null) { e.preventDefault(); setOver(i) } }}
                  onDrop={(e) => { e.preventDefault(); if (dragging !== null) move(dragging, i); setDragging(null); setOver(null) }}
                  className={cn(
                    "relative",
                    pe.superset && "pl-4 before:absolute before:top-0 before:bottom-0 before:left-1 before:w-0.5 before:rounded-full before:bg-foreground/25",
                    prevSame && "-mt-2 before:-top-2",
                    nextSame && "before:-bottom-2",
                  )}
                >
                  <ExerciseCard
                    exercise={ex}
                    pe={pe}
                    index={i}
                    count={day.exercises.length}
                    inSupersetWithNext={Boolean(nextSame)}
                    dropTarget={over === i && dragging !== null && dragging !== i}
                    dragging={dragging === i}
                    onDragStart={() => setDragging(i)}
                    onDragEnd={() => { setDragging(null); setOver(null) }}
                    onChange={(fn) => editEx(pe.key, fn)}
                    onMove={(to) => move(i, to)}
                    onRemove={() => editDay((d) => { d.exercises.splice(i, 1) })}
                    onDuplicate={() => editDay((d) => { d.exercises.splice(i + 1, 0, { ...structuredClone(pe), key: uid(), superset: null }) })}
                    onReplace={() => setPicker({ replace: pe.key })}
                    onSuperset={() => editDay((d) => {
                      const next = d.exercises[i + 1]
                      if (!next) return
                      const id = d.exercises[i].superset ?? next.superset ?? uid()
                      d.exercises[i].superset = id
                      next.superset = id
                    })}
                    onLeaveSuperset={() => editDay((d) => {
                      const cur = d.exercises[i]
                      const id = cur.superset
                      cur.superset = null
                      // Leaving from the middle splits the rest off into their own superset.
                      if (id) for (let j = i + 1; j < d.exercises.length && d.exercises[j].superset === id; j++) d.exercises[j].superset = `${id}-${i}`
                    })}
                  />
                </li>
              </Fragment>
            )
          })}
        </ol>

        <button
          type="button"
          onClick={() => setPicker({})}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-input py-5 text-sm font-medium text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
        >
          <Plus className="size-4" /> {day.exercises.length ? "Add exercises" : "Add the first exercises"}
        </button>
        {strong ? <StrongLink key={day.key} day={day} name={day.name || `Day ${active + 1}`} byId={byId} onChange={(link) => editDay((d) => { d.strong = link })} /> : null}
        </>}
        {after}
      </div>

      {/* Who it's for first, where it's seen; then how the day looks on a client's phone. */}
      <aside className="grid gap-6 max-lg:-order-1 lg:sticky lg:top-20">
        {aside}
        <div className="hidden xl:block">
          {session ? <SessionPreview name={day.name} position={active} session={session} /> : <ClientPreview day={day} dayIndex={active} byId={byId} minutes={minutes} strong={strong} />}
        </div>
      </aside>

      <ExercisePicker
        open={picker !== null}
        onOpenChange={(v) => { if (!v) setPicker(null) }}
        library={library}
        onCreateCustom={onCreateCustom}
        single={Boolean(picker?.replace)}
        title={picker?.replace ? "Swap exercise" : `Add to ${day.name || `Day ${active + 1}`}`}
        onAdd={(picked) => {
          if (picker?.replace) {
            const ex = picked[0]
            if (ex) editEx(picker.replace, (pe) => { pe.exerciseId = ex.id; if (pe.sets.length === 0) pe.sets = newPlanExercise(ex).sets })
            return
          }
          editDay((d) => { for (const ex of picked) d.exercises.push(newPlanExercise(ex)) })
        }}
      />
    </div>
  )
}

function ExerciseCard({
  exercise: ex, pe, index, count, inSupersetWithNext, dropTarget, dragging,
  onDragStart, onDragEnd, onChange, onMove, onRemove, onDuplicate, onReplace, onSuperset, onLeaveSuperset,
}: {
  exercise: Exercise; pe: PlanExercise; index: number; count: number; inSupersetWithNext: boolean; dropTarget: boolean; dragging: boolean
  onDragStart: () => void; onDragEnd: () => void; onChange: (fn: (pe: PlanExercise) => void) => void; onMove: (to: number) => void
  onRemove: () => void; onDuplicate: () => void; onReplace: () => void; onSuperset: () => void; onLeaveSuperset: () => void
}) {
  const [notesOpen, setNotesOpen] = useState(Boolean(pe.notes))
  const [howTo, setHowTo] = useState(false)
  // The steps are fetched when they're first asked for: the whole library's would be a lot to send with the page.
  const [guide, setGuide] = useState<{ id: string; guide: ExerciseGuide | null } | null>(null)
  const canShow = !ex.custom || hasGuide(ex, null)
  const showHowTo = () => {
    setHowTo(true)
    if (guide?.id !== ex.id) exerciseGuide(ex.id).then((g) => setGuide({ id: ex.id, guide: g }), () => setGuide({ id: ex.id, guide: null }))
  }
  const reps = usesReps(ex.measure)
  const time = usesTime(ex.measure)
  const weight = usesWeight(ex.measure)
  const cols = ["2.25rem", reps ? "minmax(0,7rem)" : null, time ? "minmax(0,7rem)" : null, weight ? "minmax(0,6rem)" : null, "minmax(0,4.5rem)", "1.75rem"].filter(Boolean).join(" ")
  let working = 0

  return (
    <div
      className={cn(
        "rounded-xl border bg-background transition-[box-shadow,opacity,border-color]",
        dropTarget ? "border-foreground/40 shadow-[0_0_0_3px_var(--ring)]" : "border-hairline",
        dragging && "opacity-50",
      )}
    >
      <div className="flex items-center gap-3 px-3 pt-3 pb-2">
        <span
          draggable
          onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; onDragStart() }}
          onDragEnd={onDragEnd}
          className="hidden cursor-grab text-muted-foreground/60 hover:text-foreground active:cursor-grabbing sm:block"
          aria-hidden
        >
          <GripVertical className="size-4" />
        </span>
        <ExerciseTile exercise={ex} className="size-12" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold sm:truncate">{ex.name}</h3>
            <span className="hidden sm:contents"><AppMarks exercise={ex} /></span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <MuscleChip muscle={ex.muscle} />
            <span>{EQUIPMENT[ex.equipment]}</span>
            {canShow ? (
              <button type="button" onClick={showHowTo} className="flex items-center gap-1 rounded-md px-1 py-0.5 font-medium hover:bg-muted hover:text-foreground">
                <CirclePlay className="size-3.5" /> How to
              </button>
            ) : null}
            <ExerciseGuideDialog open={howTo} onOpenChange={setHowTo} exercise={ex} guide={guide?.id === ex.id ? guide.guide : undefined} />
            <span className="contents sm:hidden"><AppMarks exercise={ex} /></span>
          </div>
        </div>
        {inSupersetWithNext ? (
          <span className="flex items-center gap-1 px-1 text-xs text-muted-foreground sm:px-2"><ArrowDown className="size-3.5" /><span className="hidden sm:inline">Straight into next</span></span>
        ) : (
        <label className="flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs text-muted-foreground hover:bg-muted sm:px-2" title="Rest after each set">
          <Clock className="size-3.5" />
          <span className="sr-only">Rest</span>
          <select
            value={pe.restSeconds ?? ""}
            onChange={(e) => onChange((p) => { p.restSeconds = e.target.value ? Number(e.target.value) : null })}
            className="cursor-pointer bg-transparent font-medium text-foreground outline-none"
          >
            {REST_OPTIONS.map((r) => <option key={r ?? "none"} value={r ?? ""}>{restLabel(r)}</option>)}
          </select>
        </label>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={`${ex.name} options`}><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {pe.superset ? (
              <DropdownMenuItem onSelect={onLeaveSuperset}><Link2Off /> Take out of superset</DropdownMenuItem>
            ) : null}
            {!inSupersetWithNext && index < count - 1 ? (
              <DropdownMenuItem onSelect={onSuperset}><Link2 /> Superset with next</DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onSelect={() => setNotesOpen(true)}><StickyNote /> Add a note</DropdownMenuItem>
            <DropdownMenuItem onSelect={onReplace}><Replace /> Swap exercise</DropdownMenuItem>
            <DropdownMenuItem onSelect={onDuplicate}><Copy /> Duplicate</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={index === 0} onSelect={() => onMove(index - 1)}><ArrowUp /> Move up</DropdownMenuItem>
            <DropdownMenuItem disabled={index === count - 1} onSelect={() => onMove(index + 1)}><ArrowDown /> Move down</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={onRemove}><Trash2 /> Remove</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Sets */}
      <div className="px-3 pb-2">
        <div className="grid items-center gap-x-1.5 px-1 pb-1 text-[11px] font-medium text-muted-foreground" style={{ gridTemplateColumns: cols }}>
          <span className="text-center">Set</span>
          {reps ? <span className="px-2">Reps</span> : null}
          {time ? <span className="px-2">{ex.measure === "distance_duration" ? "Time or distance" : "Time"}</span> : null}
          {weight ? <span className="px-2">{ex.measure === "bodyweight_reps" ? "Added kg" : "kg"}</span> : null}
          <span className="px-2">RPE</span>
          <span />
        </div>
        <div className="grid gap-1">
          {pe.sets.map((s, si) => {
            const label = s.kind === "working" ? String(++working) : SET_KINDS[s.kind].short
            return (
              <div key={si} className="group/set grid items-center gap-x-1.5" style={{ gridTemplateColumns: cols }}>
                <button
                  type="button"
                  title={`${SET_KINDS[s.kind].label}. Click to change.`}
                  onClick={() => onChange((p) => { p.sets[si].kind = KIND_ORDER[(KIND_ORDER.indexOf(s.kind) + 1) % KIND_ORDER.length] })}
                  className={cn(
                    "mx-auto grid size-7 place-items-center rounded-md text-xs font-semibold tabular-nums transition-colors",
                    s.kind === "working" ? "bg-muted text-foreground hover:bg-muted/70" :
                    s.kind === "warmup" ? "bg-[oklch(0.95_0.05_85)] text-[oklch(0.5_0.1_75)]" :
                    s.kind === "drop" ? "bg-[oklch(0.94_0.03_240)] text-[oklch(0.42_0.08_240)]" :
                    "bg-[oklch(0.94_0.04_25)] text-[oklch(0.5_0.13_25)]",
                  )}
                >
                  {label}
                </button>
                {reps ? <Cell value={s.reps} placeholder="8-10" onChange={(v) => onChange((p) => { p.sets[si].reps = v })} label={`Set ${si + 1} reps`} /> : null}
                {time ? <Cell value={s.time} placeholder={ex.measure === "distance_duration" ? "10 min" : "45s"} onChange={(v) => onChange((p) => { p.sets[si].time = v })} label={`Set ${si + 1} time`} /> : null}
                {weight ? <Cell value={s.weight} placeholder="–" inputMode="decimal" onChange={(v) => onChange((p) => { p.sets[si].weight = v.replace(/[^\d.]/g, "") })} label={`Set ${si + 1} weight`} /> : null}
                <Cell value={s.rpe} placeholder="–" inputMode="decimal" onChange={(v) => onChange((p) => { p.sets[si].rpe = v.replace(/[^\d.]/g, "").slice(0, 4) })} label={`Set ${si + 1} RPE`} />
                <button
                  type="button"
                  aria-label={`Remove set ${si + 1}`}
                  onClick={() => onChange((p) => { p.sets.splice(si, 1) })}
                  className="grid size-7 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity group-hover/set:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )
          })}
        </div>
        <button
          type="button"
          onClick={() => onChange((p) => { const last = p.sets.at(-1); p.sets.push(last ? { ...last, kind: last.kind === "warmup" ? "working" : last.kind } : blankSet(ex.measure)) })}
          className="mt-1 flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Plus className="size-3.5" /> Add set
        </button>
      </div>

      {notesOpen ? (
        <div className="border-t border-hairline px-3 py-2">
          <textarea
            value={pe.notes}
            autoFocus={!pe.notes}
            onChange={(e) => onChange((p) => { p.notes = e.target.value })}
            onBlur={() => { if (!pe.notes.trim()) setNotesOpen(false) }}
            rows={1}
            placeholder="A note for the client, e.g. pause for 1 second at the bottom"
            className="field-sizing-content w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
      ) : null}
    </div>
  )
}

function Cell({ value, placeholder, onChange, label, inputMode }: { value: string; placeholder: string; onChange: (v: string) => void; label: string; inputMode?: "decimal" }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      inputMode={inputMode}
      aria-label={label}
      className="h-8 w-full min-w-0 rounded-md bg-muted/50 px-2 text-sm tabular-nums outline-none placeholder:text-muted-foreground/50 hover:bg-muted focus:bg-background focus:ring-2 focus:ring-ring/50"
    />
  )
}

