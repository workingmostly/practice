"use client"

import { useState } from "react"
import { ChevronDown, Plus, X } from "lucide-react"
import { FILL } from "@/components/training/plan-balance"
import { Button } from "@/components/ui/button"
import { Chip } from "@/components/ui/chip"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { GROUPS, NUTRIENT_KEYS, nutrient, ukAmount, type Group, type Nutrient } from "@/lib/nutrients"
import { gramsFor, NUTRITION_TEMPLATES, type Split } from "@/lib/nutrition-templates"
import type { PlanDraft, TargetRow } from "@/lib/plan-draft"
import { suppliedBy, towards, type Supplied } from "@/lib/supplement-nutrients"
import { cn } from "@/lib/utils"

const MACROS = [
  { key: "protein_g", label: "Protein", kcal: 4, fill: FILL.push }, { key: "carbs_g", label: "Carbs", kcal: 4, fill: FILL.pull }, { key: "fat_g", label: "Fat", kcal: 9, fill: FILL.legs },
] as const
/** The ones asked for most, a tap away. The rest are under More. */
const QUICK: Nutrient[] = ["fibre", "salt", "iron", "calcium", "vitamin_d"]
const int = (s: string) => Number.parseInt(s, 10) || 0

/** Calories and macros, with where the calories come from, then any other nutrients the coach wants to set. */
export function PlanTargets({ d, edit, split: from, macros, detail }: { /** Which halves to show. */ macros: boolean; detail: boolean; d: PlanDraft; edit: (p: Partial<PlanDraft>) => void; /** A template's, to start from. */ split?: Split }) {
  // The grams follow the calories until the coach sets one themselves.
  const [split, setSplit] = useState(from)
  const grams = (calories: number, s: Split) => { const g = gramsFor(calories, s); return { protein_g: String(g.protein_g || ""), carbs_g: String(g.carbs_g || ""), fat_g: String(g.fat_g || "") } }
  const set = (k: "calories" | "protein_g" | "carbs_g" | "fat_g") => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value.replace(/\D/g, "").slice(0, 5)
    if (k !== "calories") setSplit(undefined)
    edit({ [k]: v, ...(k === "calories" && split ? grams(int(v), split) : {}) })
  }
  const choose = (s: Split) => { setSplit(s); if (int(d.calories)) edit(grams(int(d.calories), s)) }

  const target = int(d.calories)
  const parts = MACROS.map((m) => ({ ...m, kcals: int(d[m.key]) * m.kcal }))
  const sum = parts.reduce((n, p) => n + p.kcals, 0)
  const gap = sum - target
  const all = Math.max(sum, target)

  return (
    <section aria-labelledby="targets" className="rounded-xl border border-hairline">
      {macros ? <div className="p-4 sm:p-5">
        <h2 id="targets" className="text-sm font-semibold">Daily targets</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 @xl:grid-cols-4">
          <Amount id="calories" label="Calories" unit="kcal" value={d.calories} onChange={set("calories")} />
          {MACROS.map((m) => <Amount key={m.key} id={m.key} label={m.label} dot={m.fill} unit="g" value={d[m.key]} onChange={set(m.key)} />)}
        </div>
        <div aria-hidden className="mt-4 flex h-2 overflow-hidden rounded-full bg-muted">
          {parts.map((p) => <span key={p.key} className={cn("transition-[width] duration-300", p.fill)} style={{ width: `${all ? (p.kcals / all) * 100 : 0}%` }} />)}
        </div>
        <div className="mt-2 min-h-5 text-sm text-muted-foreground">
          {sum ? (
            <p>
              {target ? (Math.abs(gap) <= 50 ? "The macros match the calories." : `The macros come to ${sum.toLocaleString("en-GB")} kcal, ${Math.abs(gap).toLocaleString("en-GB")} ${gap > 0 ? "over" : "under"}.`) : `The macros come to ${sum.toLocaleString("en-GB")} kcal.`}
              {!target ? <button type="button" className="ml-1 underline underline-offset-2 hover:text-foreground" onClick={() => edit({ calories: String(sum) })}>Use as the target</button> : null}
            </p>
          ) : split ? <p>Now enter the calories and the grams fill in.</p> : <p>Set all four, or only the ones you use.</p>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-sm text-muted-foreground">Fill in the macros</span>
          {NUTRITION_TEMPLATES.map((t) => <Chip key={t.key} active={split?.protein === t.split.protein && split.carbs === t.split.carbs} onClick={() => choose(t.split)}>{t.name}</Chip>)}
        </div>
      </div> : <h2 id="targets" className="px-4 pt-4 text-sm font-semibold sm:px-5 sm:pt-5">Daily targets</h2>}
      {detail ? <Nutrients rows={d.targets} onChange={(targets) => edit({ targets })} tracked={d.detailed || d.no_diary} onTrack={() => edit({ detailed: true })} supplied={suppliedBy(d.supplements)} first={!macros} /> : null}
    </section>
  )
}

function Amount({ id, label, unit, dot, value, onChange }: { id: string; label: string; unit: string; dot?: string; value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="gap-1.5">{dot ? <span aria-hidden className={cn("size-2 rounded-full", dot)} /> : null}{label}</Label>
      <div className="relative">
        <Input id={id} inputMode="numeric" value={value} onChange={onChange} className="h-11 pr-12 text-lg font-semibold tabular-nums md:text-lg" placeholder="–" />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">{unit}</span>
      </div>
    </div>
  )
}

function Nutrients({ rows, onChange, tracked, onTrack, supplied, first }: { /** There's nothing above it. */ first: boolean; /** From the plan's supplements. */ supplied: Supplied; rows: TargetRow[]; onChange: (r: TargetRow[]) => void; tracked: boolean; onTrack: () => void }) {
  const [group, setGroup] = useState<Group>("women")
  const start = (n: Nutrient, g: Group): TargetRow => {
    const uk = ukAmount(n, g)?.toString() ?? ""
    return nutrient(n).aim === "min" ? { n, min: uk, max: "", between: false } : { n, min: "", max: uk, between: false }
  }
  const regroup = (g: Group) => {
    // Only the ones they haven't changed.
    onChange(rows.map((r) => { const was = start(r.n, group); return r.min === was.min && r.max === was.max ? start(r.n, g) : r }))
    setGroup(g)
  }
  const edit = (i: number, v: Partial<TargetRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...v } : r)))
  const add = (n: Nutrient) => onChange([...rows, start(n, group)])
  const unused = NUTRIENT_KEYS.filter((n) => !rows.some((r) => r.n === n))
  const quick = QUICK.filter((n) => unused.includes(n))
  const more = unused.filter((n) => !QUICK.includes(n))
  const clean = (s: string) => s.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 7)
  const box = (label: string, unit: string, value: string, set: (v: string) => void) => (
    <span className="relative w-24 shrink-0"><Input inputMode="decimal" aria-label={label} value={value} onChange={(e) => set(clean(e.target.value))} className="h-9 pr-9 tabular-nums" placeholder="–" /><span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">{unit}</span></span>
  )

  return (
    <div className={cn("p-4 sm:p-5", first ? "pt-2 sm:pt-2" : "border-t border-hairline")}>
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div><h3 className="text-sm font-semibold">Vitamins, fibre and more</h3>{rows.length ? null : <p className="mt-0.5 text-sm text-muted-foreground">Optional. Each starts from the UK daily amount.</p>}</div>
        {rows.length ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <label htmlFor="uk-group">UK amounts for</label>
            <NativeSelect id="uk-group" value={group} onChange={(e) => regroup(e.target.value as Group)} className="w-44 text-foreground">{GROUPS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</NativeSelect>
          </div>
        ) : null}
      </div>
      {rows.length ? (
        <ul className="mt-2 divide-y divide-hairline">
          {rows.map((r, i) => {
            const t = nutrient(r.n), also = towards(r.n, Number(r.min) || null, supplied)
            return (
              <li key={r.n} className="flex flex-wrap items-center gap-2 py-2">
                <span className="min-w-28 flex-1 basis-full text-sm font-medium @md:basis-0">{t.label}</span>
                <NativeSelect aria-label={`${t.label}: kind of target`} value={r.between ? "between" : "one"} onChange={(e) => edit(i, { between: e.target.value === "between" })} className="w-28">
                  <option value="one">{t.aim === "min" ? "At least" : "Up to"}</option><option value="between">Between</option>
                </NativeSelect>
                {r.between || t.aim === "min" ? box(`${t.label}: at least`, t.unit, r.min, (min) => edit(i, { min })) : null}
                {r.between ? <span className="text-sm text-muted-foreground">and</span> : null}
                {r.between || t.aim === "max" ? box(`${t.label}: up to`, t.unit, r.max, (max) => edit(i, { max })) : null}
                <RemoveButton label={`Remove ${t.label.toLowerCase()}`} onClick={() => onChange(rows.filter((_, j) => j !== i))} />
                {also ? <p className="-mt-1 basis-full text-sm text-muted-foreground">{also}</p> : null}
              </li>
            )
          })}
        </ul>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {quick.map((n) => <Chip key={n} active={false} onClick={() => add(n)}><span className="inline-flex items-center gap-1"><Plus className="size-3 text-muted-foreground" />{nutrient(n).label}</span></Chip>)}
        {more.length ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild><button type="button" className="inline-flex h-7 items-center gap-1 rounded-full border border-input px-2.5 text-xs font-medium hover:border-foreground/30">More <ChevronDown className="size-3 text-muted-foreground" /></button></DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-h-80 w-56">
              {([["food", "From food labels"], ["mineral", "Minerals"], ["vitamin", "Vitamins"]] as const).filter(([kind]) => more.some((n) => nutrient(n).kind === kind)).map(([kind, label], k) => (
                <div key={kind}>
                  {k ? <DropdownMenuSeparator /> : null}
                  <DropdownMenuLabel className="text-xs text-muted-foreground">{label}</DropdownMenuLabel>
                  {more.filter((n) => nutrient(n).kind === kind).map((n) => <DropdownMenuItem key={n} onSelect={() => add(n)}>{nutrient(n).label}</DropdownMenuItem>)}
                </div>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
      {rows.length ? <p className="mt-3 text-xs text-pretty text-muted-foreground">These are for healthy adults. Change them if your client is pregnant, unwell or has been told something different.{rows.some((r) => r.n === "potassium") ? " Don’t set potassium for anyone with kidney disease or heart failure, or on blood pressure tablets, unless their GP or dietitian agrees." : null}</p> : null}
      {rows.length && !tracked ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2.5 text-sm">
          <span className="min-w-0 flex-1 basis-56">To see how close they get, clients need to search for their food.</span>
          <Button type="button" size="sm" variant="outline" onClick={onTrack}>Turn on food search</Button>
        </div>
      ) : null}
    </div>
  )
}

export function RemoveButton({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild><Button type="button" size="icon-sm" variant="ghost" aria-label={label} className={cn("shrink-0 text-muted-foreground", className)} onClick={onClick}><X /></Button></TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
