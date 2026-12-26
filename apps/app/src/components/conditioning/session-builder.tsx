"use client"

import { useState } from "react"
import { ArrowDown, ArrowUp, Copy, MoreHorizontal, Play, Plus, Repeat, Trash2, X } from "lucide-react"
import { ClientPhone } from "@/components/plans/phone"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { NativeSelect } from "@/components/ui/native-select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { EFFORTS, SPORTS, UNITS, blockName, sessionMinutes, type Block, type Effort, type Session, type Sport, type Step, type Unit } from "@/lib/conditioning"
import { cn } from "@/lib/utils"
import { EFFORT_FILL, SPORT_ICONS, SessionShape, StepList, sessionSummary } from "./session-bits"

/** What a new step starts as, in the distances that sport is usually set in. */
const REPEATS: Record<Sport, [Partial<Step>, Partial<Step>]> = {
  run: [{ amount: "400", unit: "m" }, { amount: "90", unit: "sec" }],
  cycle: [{ amount: "3", unit: "min" }, { amount: "2", unit: "min" }],
  swim: [{ amount: "50", unit: "m" }, { amount: "20", unit: "sec", effort: "rest" }],
  row: [{ amount: "500", unit: "m" }, { amount: "90", unit: "sec" }],
  other: [{ amount: "1", unit: "min" }, { amount: "1", unit: "min" }],
}
const newStep = (o: Partial<Step> = {}): Step => ({ amount: "10", unit: "min", effort: "easy", target: "", ...o })
const isRepeat = (b: Block) => b.times > 1 || b.steps.length > 1

/** What a run, ride or swim is made of, a step at a time: the inside of a day in the training builder. */
export function SessionBuilder({ session: s, onChange }: { session: Session; onChange: (s: Session) => void }) {
  const set = (patch: Partial<Session>) => onChange({ ...s, ...patch })
  const setBlock = (i: number, b: Block | null) => set({ blocks: b ? s.blocks.map((x, j) => (j === i ? b : x)) : s.blocks.filter((_, j) => j !== i) })
  const move = (i: number, to: number) => { const c = [...s.blocks]; const [b] = c.splice(i, 1); c.splice(to, 0, b); set({ blocks: c }) }
  // Anything new goes before the cool-down, if there is one.
  const add = (b: Block) => { const end = s.blocks.length - (blockName(s, s.blocks.length - 1) === "Cool down" ? 1 : 0); set({ blocks: s.blocks.toSpliced(end, 0, b) }) }
  const full = s.blocks.length >= 30

  return (
    <>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Sport">
        {(Object.keys(SPORTS) as Sport[]).map((k) => {
          const Icon = SPORT_ICONS[k]
          return <button key={k} type="button" role="radio" aria-checked={s.sport === k} onClick={() => set({ sport: k })} className={cn("flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm transition-colors", s.sport === k ? "border-foreground bg-muted/60 font-medium" : "border-hairline text-muted-foreground hover:text-foreground")}><Icon className="size-4" />{SPORTS[k]}</button>
        })}
      </div>

      {sessionMinutes(s) ? <SessionShape session={s} className="mt-6 h-20" /> : null}

      <ol className="mt-4 grid gap-2">
        {s.blocks.map((b, i) => (
          <BlockRow
            key={i} block={b} name={blockName(s, i)} onChange={(x) => setBlock(i, x)}
            onCopy={full ? undefined : () => set({ blocks: [...s.blocks.slice(0, i + 1), structuredClone(b), ...s.blocks.slice(i + 1)] })}
            onUp={i ? () => move(i, i - 1) : undefined} onDown={i < s.blocks.length - 1 ? () => move(i, i + 1) : undefined}
          />
        ))}
      </ol>
      {!s.blocks.length ? (
        <div className="rounded-xl border border-dashed border-input px-5 py-8 text-center">
          <p className="font-medium">What are they doing?</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-pretty text-muted-foreground">A step is a time or a distance, and how hard it should feel. Repeats are for intervals.</p>
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="outline" disabled={full} onClick={() => add({ times: 1, steps: [newStep()] })}><Plus /> Step</Button>
        <Button variant="outline" disabled={full} onClick={() => { const [work, off] = REPEATS[s.sport]; add({ times: 6, steps: [newStep({ effort: "hard", ...work }), newStep(off)] }) }}><Repeat /> Repeats</Button>
      </div>

      <label className="mt-8 grid gap-1.5 text-sm font-medium">Note for this session
        <textarea value={s.note} onChange={(e) => set({ note: e.target.value })} maxLength={1000} rows={2} placeholder="What to focus on, or where to do it" className="field-sizing-content min-h-16 w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm font-normal outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" />
      </label>
    </>
  )
}

/** The session as the client sees it, before they start. */
export function SessionPreview({ name, position, session: s }: { name: string; position: number; session: Session }) {
  return (
    <ClientPhone>
      <div className="px-4 pt-5 pb-4">
        <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Day {position + 1}</p>
        <h4 className="mt-0.5 text-lg font-semibold tracking-tight">{name || `Day ${position + 1}`}</h4>
        <p className="mt-0.5 text-xs text-muted-foreground">{sessionSummary(s)}</p>
        {s.blocks.length ? (
          <>
            <SessionShape session={s} className="mt-3" />
            <span className="mt-4 flex h-9 items-center justify-center gap-1.5 rounded-lg bg-foreground text-xs font-medium text-background"><Play className="size-3.5" /> Start</span>
            {s.note ? <p className="mt-4 text-xs text-pretty whitespace-pre-line">{s.note}</p> : null}
            <StepList session={s} className="mt-3" />
          </>
        ) : <p className="py-10 text-center text-xs text-muted-foreground">Add steps to see the session here.</p>}
      </div>
    </ClientPhone>
  )
}

function BlockRow({ block: b, name, onChange, onCopy, onUp, onDown }: { block: Block; name: string | null; onChange: (b: Block | null) => void; onCopy?: () => void; onUp?: () => void; onDown?: () => void }) {
  const setStep = (i: number, s: Step | null) => {
    const steps = s ? b.steps.map((x, j) => (j === i ? s : x)) : b.steps.filter((_, j) => j !== i)
    onChange(steps.length ? { ...b, steps } : null)
  }
  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="Step options"><MoreHorizontal /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {isRepeat(b) ? null : <DropdownMenuItem onSelect={() => onChange({ ...b, times: 2 })}><Repeat /> Repeat this</DropdownMenuItem>}
        <DropdownMenuItem disabled={!onCopy} onSelect={onCopy}><Copy /> Duplicate</DropdownMenuItem>
        <DropdownMenuItem disabled={!onUp} onSelect={onUp}><ArrowUp /> Move up</DropdownMenuItem>
        <DropdownMenuItem disabled={!onDown} onSelect={onDown}><ArrowDown /> Move down</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onChange(null)}><Trash2 /> Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
  if (!isRepeat(b)) return <li className="rounded-xl border border-hairline p-3"><StepRow step={b.steps[0]} name={name} onChange={(s) => setStep(0, s)}>{menu}</StepRow></li>
  return (
    <li className="rounded-xl border border-hairline bg-muted/30 p-3">
      <div className="mb-3 flex items-center gap-2 text-sm">
        <Repeat className="size-4 text-muted-foreground" />
        <span className="font-medium">Repeat</span>
        <Times value={b.times} onChange={(times) => onChange({ ...b, times })} />
        <span className="text-muted-foreground">times</span>
        <span className="ml-auto">{menu}</span>
      </div>
      <div className="grid gap-3">
        {b.steps.map((s, i) => (
          <StepRow key={i} step={s} onChange={(x) => setStep(i, x)}>
            <Tooltip>
              <TooltipTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="Remove" onClick={() => setStep(i, null)}><X /></Button></TooltipTrigger>
              <TooltipContent>Remove</TooltipContent>
            </Tooltip>
          </StepRow>
        ))}
      </div>
      {b.steps.length < 10 ? <Button size="sm" variant="ghost" className="mt-2 -ml-1 text-muted-foreground" onClick={() => onChange({ ...b, steps: [...b.steps, newStep({ amount: "1" })] })}><Plus /> Step</Button> : null}
    </li>
  )
}

/** Can be empty while it's being typed; leaving it puts back a number that makes sense. */
function Times({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [text, setText] = useState<string | null>(null)
  return (
    <input
      aria-label="How many times" inputMode="numeric" value={text ?? String(value)} onBlur={() => setText(null)}
      onChange={(e) => { const t = e.target.value.replace(/\D/g, "").slice(0, 2); setText(t); const n = Number(t); if (n >= 1 && n <= 50) onChange(n) }}
      className="h-8 w-12 rounded-lg border border-input bg-background text-center text-sm tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
    />
  )
}

function StepRow({ step: s, name, onChange, children }: { step: Step; name?: string | null; onChange: (s: Step) => void; children: React.ReactNode }) {
  return (
    <div>
      {name ? <p className="mb-2 text-xs font-medium text-muted-foreground">{name}</p> : null}
      <div className="flex items-start gap-2">
        <span className={cn("mt-0.5 h-8 w-1 shrink-0 rounded-full", EFFORT_FILL[s.effort])} />
        <div className="flex min-w-0 flex-1 flex-wrap gap-2">
          <input aria-label="How long or far" inputMode="decimal" value={s.amount} onChange={(e) => { const v = e.target.value.replace(",", "."); if (/^\d*\.?\d*$/.test(v)) onChange({ ...s, amount: v.slice(0, 6) }) }} className="h-9 w-16 rounded-lg border border-input bg-background px-2 text-center text-sm tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" />
          <NativeSelect aria-label="Unit" className="w-24" value={s.unit} onChange={(e) => onChange({ ...s, unit: e.target.value as Unit })}>
            {(Object.keys(UNITS) as Unit[]).map((u) => <option key={u} value={u}>{UNITS[u]}</option>)}
          </NativeSelect>
          <NativeSelect aria-label="How hard" className="w-28" value={s.effort} onChange={(e) => onChange({ ...s, effort: e.target.value as Effort })}>
            {(Object.keys(EFFORTS) as Effort[]).map((k) => <option key={k} value={k}>{EFFORTS[k]}</option>)}
          </NativeSelect>
          <input aria-label="Pace, heart rate or cue" value={s.target} onChange={(e) => onChange({ ...s, target: e.target.value })} maxLength={60} placeholder="Pace or cue" className="h-9 min-w-36 flex-1 rounded-lg border border-input bg-background px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" />
        </div>
        <span className="mt-0.5">{children}</span>
      </div>
    </div>
  )
}
