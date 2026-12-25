"use client"

import { useId, useState } from "react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type { GuideTool as Tool } from "@/lib/guide-articles"
import { bedtimes, caffeineStops, KG_PER_LB, PROTEIN_GOALS, proteinTarget, warmUpSets, type ProteinGoal } from "@/lib/guide-tools"

/** The small calculators in Practice's guides. What's typed stays on the page. */
export function GuideTool({ tool }: { tool: Tool }) {
  return tool === "protein" ? <Protein /> : tool === "bedtime" ? <Bedtime /> : tool === "caffeine" ? <Caffeine /> : <WarmUp />
}

const Box = ({ children }: { children: React.ReactNode }) => <div className="my-1 rounded-2xl border border-hairline p-4 shadow-card sm:p-5">{children}</div>

function Answers({ rows }: { rows: [string, string][] }) {
  return (
    <dl aria-live="polite" className="mt-4 grid gap-px overflow-hidden rounded-xl" style={{ background: "color-mix(in oklab, var(--tone) 26%, transparent)" }}>
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-baseline justify-between gap-4 px-4 py-3" style={{ background: "color-mix(in oklab, var(--tone) 13%, var(--background))" }}>
          <dt className="text-sm leading-snug">{k}</dt><dd className="shrink-0 font-semibold text-foreground tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function Choices<T extends string>({ value, options, onPick, label }: { value: T; options: [T, string][]; onPick: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={v === value} onClick={() => onPick(v)}
          className={cn("rounded-full border px-3 py-1.5 text-sm leading-tight font-medium transition-colors", v === value ? "border-foreground bg-foreground text-background" : "border-hairline hover:bg-muted")}>{text}</button>
      ))}
    </div>
  )
}

const num = (s: string) => Number(s.replace(",", "."))

function Protein() {
  const id = useId()
  const [weight, setWeight] = useState("70")
  const [unit, setUnit] = useState<"kg" | "lb">("kg")
  const [goal, setGoal] = useState<ProteinGoal>("build")
  const t = proteinTarget(num(weight) * (unit === "lb" ? KG_PER_LB : 1), goal)
  const change = (u: "kg" | "lb") => {
    if (u === unit) return
    const n = num(weight)
    if (n > 0) setWeight(String(Math.round(u === "lb" ? n / KG_PER_LB : n * KG_PER_LB)))
    setUnit(u)
  }
  return (
    <Box>
      <label htmlFor={id} className="block w-fit text-sm font-medium text-foreground">Your weight, or your goal weight if you have a lot to lose</label>
      <div className="mt-1.5 flex items-center gap-3">
        <Input id={id} inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} className="w-24" />
        <Choices label="Units" value={unit} options={[["kg", "kg"], ["lb", "lb"]]} onPick={change} />
      </div>
      <p className="mt-4 mb-1.5 text-sm font-medium text-foreground">Your goal</p>
      <Choices label="Your goal" value={goal} options={(Object.keys(PROTEIN_GOALS) as ProteinGoal[]).map((g) => [g, PROTEIN_GOALS[g].label])} onPick={setGoal} />
      {t ? <Answers rows={[["Protein a day", `${t.low}g to ${t.high}g`], ["Over four meals, each", t.meal[0] === t.meal[1] ? `about ${t.meal[0]}g` : `${t.meal[0]}g to ${t.meal[1]}g`]]} /> : <p className="mt-4 text-sm text-muted-foreground">Type your weight to see your range.</p>}
      <p className="mt-3 text-[13px] leading-snug text-muted-foreground">{PROTEIN_GOALS[goal].why}. If your coach has given you a target, use that. If you have kidney disease, check with your doctor first.</p>
    </Box>
  )
}

function Bedtime() {
  const id = useId()
  const [wake, setWake] = useState("07:00")
  const t = bedtimes(wake)
  return (
    <Box>
      <label htmlFor={id} className="block w-fit text-sm font-medium text-foreground">I need to be up at</label>
      <Input id={id} type="time" value={wake} onChange={(e) => setWake(e.target.value)} className="mt-1.5 w-32" />
      {t ? <Answers rows={[["Warm shower or bath", `around ${t.shower}`], ["Lights down, phone away", `around ${t.wind}`], ["In bed", t.bed], ["The latest, for 7 hours", t.latest]]} /> : null}
      <p className="mt-3 text-[13px] leading-snug text-muted-foreground">For 8 hours’ sleep, with 15 minutes to drop off. Try it for two weeks, then move it earlier or later to suit you.</p>
    </Box>
  )
}

function Caffeine() {
  const id = useId()
  const [bed, setBed] = useState("22:30")
  const t = caffeineStops(bed)
  return (
    <Box>
      <label htmlFor={id} className="block w-fit text-sm font-medium text-foreground">I go to bed at</label>
      <Input id={id} type="time" value={bed} onChange={(e) => setBed(e.target.value)} className="mt-1.5 w-32" />
      {t ? <Answers rows={[["Last strong pre-workout", t.strong], ["Last coffee, to be safe", t.coffee], ["Last small coffee (100mg), if you sleep well", t.latest]]} /> : null}
    </Box>
  )
}

function WarmUp() {
  const id = useId()
  const [weight, setWeight] = useState("60")
  const sets = warmUpSets(num(weight))
  return (
    <Box>
      <label htmlFor={id} className="block w-fit text-sm font-medium text-foreground">Today’s working weight</label>
      <div className="mt-1.5 flex items-center gap-2"><Input id={id} inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} className="w-24" /><span className="text-sm text-muted-foreground">kg</span></div>
      {sets ? <Answers rows={[...sets.map((s, i): [string, string] => [`Warm-up ${i + 1}`, `${s.kg}kg × ${s.reps}`]), ["Then your working sets", `${num(weight)}kg`]]} /> : <p className="mt-4 text-sm text-muted-foreground">Type a weight between 10kg and 500kg to see your sets.</p>}
      <p className="mt-3 text-[13px] leading-snug text-muted-foreground">Rounded to 2.5kg. A full-size barbell is usually 20kg on its own, so start with just the bar if a set comes out lighter.</p>
    </Box>
  )
}
