"use client"

import { useState } from "react"
import { BookOpen, FlaskConical, Library, Plus, Salad, ScanSearch, UtensilsCrossed, X, type LucideIcon } from "lucide-react"
import { PickDialog } from "@/components/content/pick-dialog"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Switch } from "@/components/ui/switch"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { Reading } from "@/lib/data/content"
import { MEALS } from "@/lib/nutrition"
import { GROUPS, NUTRIENT_KEYS, nutrient, ukAmount, type Group, type Nutrient } from "@/lib/nutrients"
import { FOOD_LISTS, type Extras, type FoodLine } from "@/lib/plan-extras"

/** The same as Extras, while it's being typed: rows can be empty, and are left out when it's saved. */
type Row = { n: Nutrient; min: string; max: string; between: boolean }
export type ExtrasDraft = {
  targets?: Row[]; foods?: Record<"more" | "limit" | "avoid", FoodLine[]>; meals?: Record<"breakfast" | "lunch" | "dinner" | "snacks", string[]>
  content?: string[]; detailed?: boolean; hide_numbers?: boolean
}
type Part = "targets" | "foods" | "meals" | "content" | "detailed"

const PARTS: { key: Part; label: string; hint: string; icon: LucideIcon }[] = [
  { key: "targets", label: "More targets", hint: "Fibre, salt, vitamins and minerals", icon: FlaskConical },
  { key: "foods", label: "Foods", hint: "What to eat more of, less of or avoid", icon: Salad },
  { key: "meals", label: "Meals", hint: "Ideas for breakfast, lunch and dinner", icon: UtensilsCrossed },
  { key: "content", label: "Guides and documents", hint: "Things for them to read", icon: BookOpen },
  { key: "detailed", label: "Detailed food diary", hint: "They search for foods, you see the nutrients", icon: ScanSearch },
]
const EMPTY: Record<Part, ExtrasDraft> = {
  targets: { targets: [] }, foods: { foods: { more: [{ name: "" }], limit: [], avoid: [] } }, meals: { meals: { breakfast: [""], lunch: [""], dinner: [""], snacks: [] } },
  content: { content: [] }, detailed: { detailed: true },
}

export const toDraft = (e: Extras): ExtrasDraft => ({
  ...e, targets: e.targets?.map((t) => ({ n: t.n, min: t.min?.toString() ?? "", max: t.max?.toString() ?? "", between: t.min != null && t.max != null })),
})
const num = (s: string) => (s.trim() && Number.isFinite(Number(s)) ? Number(s) : undefined)
export function fromDraft(d: ExtrasDraft): Extras {
  const foods = d.foods && (Object.fromEntries(Object.entries(d.foods).map(([k, l]) => [k, l.filter((f) => f.name.trim()).map((f) => ({ name: f.name.trim(), ...(f.note?.trim() ? { note: f.note.trim() } : {}) }))])) as Extras["foods"])
  const meals = d.meals && (Object.fromEntries(Object.entries(d.meals).map(([k, l]) => [k, l.map((s) => s.trim()).filter(Boolean)])) as Extras["meals"])
  const targets = d.targets?.flatMap((t) => {
    const aim = nutrient(t.n).aim
    const [min, max] = [t.between || aim === "min" ? num(t.min) : undefined, t.between || aim === "max" ? num(t.max) : undefined]
    return min == null && max == null ? [] : [{ n: t.n, ...(min != null ? { min } : {}), ...(max != null ? { max } : {}) }]
  })
  return { ...(targets ? { targets } : {}), ...(foods ? { foods } : {}), ...(meals ? { meals } : {}), ...(d.content ? { content: d.content } : {}), ...(d.detailed ? { detailed: true, hide_numbers: Boolean(d.hide_numbers) } : {}) }
}

/** Everything a plan can have beyond calories and macros. Until a coach adds something it's only one button. */
export function PlanExtras({ value, onChange, library }: { value: ExtrasDraft; onChange: (v: ExtrasDraft) => void; library: Reading }) {
  const on = (k: Part) => value[k] !== undefined && value[k] !== false
  const left = PARTS.filter((p) => !on(p.key))
  const remove = (k: Part) => {
    const next = { ...value }
    delete next[k]
    if (k === "detailed") delete next.hide_numbers
    onChange(next)
  }
  const set = (v: ExtrasDraft) => onChange({ ...value, ...v })
  const part = (k: Part) => { const p = PARTS.find((x) => x.key === k)!; return { icon: p.icon, title: p.label, onRemove: () => remove(k) } }

  return (
    <div className="grid gap-4">
      {on("targets") ? <Targets {...part("targets")} rows={value.targets!} onChange={(targets) => set({ targets })} tracked={Boolean(value.detailed)} onTrack={() => set({ detailed: true })} /> : null}

      {value.foods ? (
        <Section {...part("foods")}>
          <div className="grid gap-5">
            {FOOD_LISTS.map((l) => {
              const list = value.foods![l.value]
              const change = (next: FoodLine[]) => set({ foods: { ...value.foods!, [l.value]: next } })
              return (
                <div key={l.value}>
                  <p className="mb-1.5 text-sm font-medium">{l.label}</p>
                  <div className="grid gap-2">
                    {list.map((f, i) => (
                      <div key={i} className="flex gap-2">
                        <div className="grid min-w-0 flex-1 gap-1.5 sm:grid-cols-2 sm:gap-2">
                        <Input value={f.name} maxLength={120} aria-label={`${l.label}: food`} placeholder={l.add} autoFocus={!f.name && i > 0} onChange={(e) => change(list.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (f.name.trim() && i === list.length - 1) change([...list, { name: "" }]) } }} />
                        <Input value={f.note ?? ""} maxLength={200} aria-label={`${l.label}: how much, or a swap`} placeholder="How much, or a swap" onChange={(e) => change(list.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault() }} />
                        </div>
                        <Remove label={`Remove ${f.name || "this"}`} onClick={() => change(list.filter((_, j) => j !== i))} />
                      </div>
                    ))}
                    <AddRow onClick={() => change([...list, { name: "" }])}>Add a food</AddRow>
                  </div>
                </div>
              )
            })}
          </div>
        </Section>
      ) : null}

      {value.meals ? (
        <Section {...part("meals")} hint="Give more than one option and your client picks.">
          <div className="grid gap-5">
            {MEALS.map((m) => {
              const list = value.meals![m.value]
              const change = (next: string[]) => set({ meals: { ...value.meals!, [m.value]: next } })
              return (
                <div key={m.value}>
                  <p className="mb-1.5 text-sm font-medium">{m.label}</p>
                  <div className="grid gap-2">
                    {list.map((o, i) => (
                      <div key={i} className="flex gap-2">
                        <Input value={o} maxLength={300} aria-label={`${m.label} option ${i + 1}`} placeholder={MEAL_EG[m.value]} autoFocus={!o && i > 0} onChange={(e) => change(list.map((x, j) => (j === i ? e.target.value : x)))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (o.trim() && i === list.length - 1) change([...list, ""]) } }} />
                        <Remove label={`Remove option ${i + 1}`} onClick={() => change(list.filter((_, j) => j !== i))} />
                      </div>
                    ))}
                    {list.length < 10 ? <AddRow onClick={() => change([...list, ""])}>{list.length ? "Another option" : "Add an option"}</AddRow> : null}
                  </div>
                </div>
              )
            })}
          </div>
        </Section>
      ) : null}

      {value.content ? <Content {...part("content")} ids={value.content} onChange={(content) => set({ content })} library={library} /> : null}

      {value.detailed ? (
        <Section {...part("detailed")} hint="Clients search everyday UK foods and say how much they had. They can also note hunger, mood and symptoms. You see their nutrients, not just macros.">
          <label className="flex items-start justify-between gap-4 text-sm">
            <span><span className="font-medium">Hide the numbers from clients</span><span className="mt-0.5 block text-muted-foreground">They log food without seeing calories, macros or targets. You still see them for foods they pick from the list.</span></span>
            <Switch checked={Boolean(value.hide_numbers)} onCheckedChange={(hide_numbers) => set({ hide_numbers })} />
          </label>
        </Section>
      ) : null}

      {left.length ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button type="button" size="sm" variant="outline" className="justify-self-start"><Plus /> Add to this plan</Button></DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-80">
            {left.map((p) => (
              <DropdownMenuItem key={p.key} onSelect={() => set(structuredClone(EMPTY[p.key]))} className="items-start gap-3 py-2">
                <p.icon className="mt-0.5" /><span><span className="block font-medium">{p.label}</span><span className="block text-xs text-muted-foreground">{p.hint}</span></span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  )
}
const MEAL_EG = { breakfast: "Porridge with berries and a spoon of seeds", lunch: "Lentil soup and a slice of wholemeal toast", dinner: "Baked salmon, new potatoes and greens", snacks: "A handful of nuts" }

type Head = { icon: LucideIcon; title: string; onRemove: () => void }

function Section({ icon: Icon, title, hint, onRemove, children }: Head & { hint?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="rounded-xl border border-hairline p-4">
      <div className="mb-3 flex items-start gap-2.5">
        <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">{title}</h3>{hint ? <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{hint}</p> : null}</div>
        <Remove label={`Take ${title.toLowerCase()} off this plan`} onClick={onRemove} />
      </div>
      {children}
    </section>
  )
}

function Remove({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild><Button type="button" size="icon-sm" variant="ghost" aria-label={label} className="shrink-0 self-center text-muted-foreground" onClick={onClick}><X /></Button></TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
const AddRow = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => <Button type="button" size="sm" variant="ghost" className="-ml-2 justify-self-start text-muted-foreground" onClick={onClick}><Plus /> {children}</Button>

function Targets({ rows, onChange, tracked, onTrack, ...head }: Head & { rows: Row[]; onChange: (r: Row[]) => void; tracked: boolean; onTrack: () => void }) {
  const [group, setGroup] = useState<Group>("women")
  const start = (n: Nutrient, g: Group): Row => {
    const uk = ukAmount(n, g)?.toString() ?? ""
    return nutrient(n).aim === "min" ? { n, min: uk, max: "", between: false } : { n, min: "", max: uk, between: false }
  }
  const regroup = (g: Group) => {
    // Only the ones they haven't changed.
    onChange(rows.map((r) => { const was = start(r.n, group); return r.min === was.min && r.max === was.max ? start(r.n, g) : r }))
    setGroup(g)
  }
  const edit = (i: number, v: Partial<Row>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...v } : r)))
  const unused = NUTRIENT_KEYS.filter((n) => !rows.some((r) => r.n === n))
  const clean = (s: string) => s.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 7)
  const box = (label: string, unit: string, value: string, set: (v: string) => void) => (
    <span className="relative w-24 shrink-0"><Input inputMode="decimal" aria-label={label} value={value} onChange={(e) => set(clean(e.target.value))} className="pr-9" placeholder="–" /><span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">{unit}</span></span>
  )
  return (
    <Section {...head}>
      <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-muted-foreground">
        <label htmlFor="uk-group">Start from the UK daily amounts for</label>
        <NativeSelect id="uk-group" value={group} onChange={(e) => regroup(e.target.value as Group)} className="h-8 w-44 text-foreground">{GROUPS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</NativeSelect>
      </div>
      {rows.length ? (
        <ul className="mb-2 divide-y divide-hairline">
          {rows.map((r, i) => {
            const d = nutrient(r.n)
            return (
              <li key={r.n} className="flex flex-wrap items-center gap-2 py-2">
                <span className="min-w-28 flex-1 basis-full text-sm font-medium sm:basis-0">{d.label}</span>
                <NativeSelect aria-label={`${d.label}: kind of target`} value={r.between ? "between" : "one"} onChange={(e) => edit(i, { between: e.target.value === "between" })} className="w-28">
                  <option value="one">{d.aim === "min" ? "At least" : "Up to"}</option><option value="between">Between</option>
                </NativeSelect>
                {r.between || d.aim === "min" ? box(`${d.label}: at least`, d.unit, r.min, (min) => edit(i, { min })) : null}
                {r.between ? <span className="text-sm text-muted-foreground">and</span> : null}
                {r.between || d.aim === "max" ? box(`${d.label}: up to`, d.unit, r.max, (max) => edit(i, { max })) : null}
                <Remove label={`Remove ${d.label.toLowerCase()}`} onClick={() => onChange(rows.filter((_, j) => j !== i))} />
              </li>
            )
          })}
        </ul>
      ) : null}
      {unused.length ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button type="button" size="sm" variant="ghost" className="-ml-2 text-muted-foreground"><Plus /> Add a target</Button></DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-80 w-56">
            {([["food", "From food labels"], ["mineral", "Minerals"], ["vitamin", "Vitamins"]] as const).map(([kind, label], k) => {
              const these = unused.filter((n) => nutrient(n).kind === kind)
              return these.length ? (
                <div key={kind}>
                  {k ? <DropdownMenuSeparator /> : null}
                  <DropdownMenuLabel className="text-xs text-muted-foreground">{label}</DropdownMenuLabel>
                  {these.map((n) => <DropdownMenuItem key={n} onSelect={() => onChange([...rows, start(n, group)])}>{nutrient(n).label}</DropdownMenuItem>)}
                </div>
              ) : null
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      {rows.length ? <p className="mt-2 text-xs text-pretty text-muted-foreground">These are for healthy adults. Change them if your client is pregnant, unwell or has been told something different.{rows.some((r) => r.n === "potassium") ? " Don’t set potassium for anyone with kidney disease or heart failure, or on blood pressure tablets, unless their GP or dietitian agrees." : null}</p> : null}
      {rows.length && !tracked ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2.5 text-sm">
          <span className="min-w-0 flex-1 basis-56">Want to see how close they get? They’ll need the detailed diary.</span>
          <Button type="button" size="sm" variant="outline" onClick={onTrack}>Turn it on</Button>
        </div>
      ) : null}
    </Section>
  )
}

function Content({ ids, onChange, library, ...head }: Head & { ids: string[]; onChange: (ids: string[]) => void; library: Reading }) {
  const [picking, setPicking] = useState(false)
  const known = ids.flatMap((id) => library.find((l) => l.id === id) ?? [])
  return (
    <Section {...head} hint="Your client opens these from their plan.">
      {known.length ? (
        <ul className="mb-2 divide-y divide-hairline rounded-lg border border-hairline">
          {known.map((l) => (
            <li key={l.id} className="flex items-center gap-3 py-1 pr-1 pl-3 text-sm">
              <span className="min-w-0 flex-1 truncate font-medium">{l.title}</span>
              {l.practice ? <span className="text-xs text-muted-foreground">Practice guide</span> : null}
              <Remove label={`Remove ${l.title}`} onClick={() => onChange(ids.filter((x) => x !== l.id))} />
            </li>
          ))}
        </ul>
      ) : null}
      <Button type="button" size="sm" variant="outline" onClick={() => setPicking(true)}><Library /> Choose from your content</Button>
      {picking ? (
        <PickDialog
          title="Add guides and documents" description="From your content library, and Practice’s guides." search="Search content" verb="Add" empty={null}
          options={library.filter((l) => !ids.includes(l.id)).map((l) => ({ id: l.id, name: l.title, note: l.practice ? "Practice guide" : undefined }))}
          onPick={async (more) => onChange([...ids, ...more].slice(0, 20))} onClose={() => setPicking(false)}
        />
      ) : null}
    </Section>
  )
}
