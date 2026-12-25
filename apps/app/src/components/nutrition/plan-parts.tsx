"use client"

import { useState } from "react"
import { BookOpen, ChevronDown, Library, Link2, Plus, Salad, Trash2, UtensilsCrossed, type LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { PickDialog } from "@/components/content/pick-dialog"
import { Button } from "@/components/ui/button"
import { Chip } from "@/components/ui/chip"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { Reading } from "@/lib/data/content"
import { GUIDES, guideId } from "@/lib/guides"
import { MEALS } from "@/lib/nutrition"
import type { PlanDraft } from "@/lib/plan-draft"
import { FOOD_LISTS, type FoodLine } from "@/lib/plan-extras"
import { cn } from "@/lib/utils"
import { FoodsArt, GuidesArt, LinkArt, MealsArt } from "./plan-art"
import { RemoveButton } from "./plan-targets"

type Part = "meals" | "foods" | "content" | "link"
type Draft = Pick<PlanDraft, Part>

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const PARTS: { key: Part; label: string; hint: string; icon: LucideIcon; art: React.ReactNode; empty: Draft; text: (d: Draft) => string }[] = [
  { key: "meals", label: "Meal ideas", hint: "Options for each meal", icon: UtensilsCrossed, art: <MealsArt />, empty: { meals: { breakfast: [""], lunch: [""], dinner: [""], snacks: [""] } }, text: (d) => plural(Object.values(d.meals!).flat().filter((s) => s.trim()).length, "idea") },
  {
    key: "foods", label: "Foods", hint: "To eat more of, less of or avoid", icon: Salad, art: <FoodsArt />, empty: { foods: { more: [], limit: [], avoid: [] } },
    text: (d) => { const n = (k: "more" | "limit" | "avoid") => d.foods![k].filter((f) => f.name.trim()).length; return [n("more") && `${n("more")} to eat more of`, n("limit") && `${n("limit")} to have less of`, n("avoid") && `${n("avoid")} to avoid`].filter(Boolean).join(", ") },
  },
  { key: "content", label: "Guides and documents", hint: "Things for them to read", icon: BookOpen, art: <GuidesArt />, empty: { content: [] }, text: (d) => plural(d.content!.length, "thing") + " to read" },
  { key: "link", label: "Your own plan", hint: "Link to a Google Doc or Notion page", icon: Link2, art: <LinkArt />, empty: { link: "" }, text: (d) => { try { return new URL(d.link!).hostname.replace(/^www\./, "") } catch { return "" } } },
]

/** Everything a plan can give a client to follow. What's been added comes first, then what else there is. */
export function PlanParts({ d, edit, library }: { d: PlanDraft; edit: (p: Partial<PlanDraft>) => void; library: Reading }) {
  // Saved ones start closed, so a full plan still fits on a page.
  const [open, setOpen] = useState<Part[]>([])
  const left = PARTS.filter((p) => d[p.key] === undefined)
  const add = (p: (typeof PARTS)[number]) => { edit(structuredClone(p.empty)); setOpen((o) => [...o, p.key]) }
  const remove = (p: (typeof PARTS)[number]) => {
    const was = { [p.key]: d[p.key] }
    const typed = p.text(d) && !p.text(d).startsWith("0 ")
    edit({ [p.key]: undefined })
    if (typed) toast(`${p.label} taken off`, { action: { label: "Undo", onClick: () => edit(was) } })
  }

  return (
    <>
      {PARTS.filter((p) => d[p.key] !== undefined).map((p) => {
        const on = open.includes(p.key)
        const text = p.text(d)
        return (
          <section key={p.key} aria-label={p.label} className="rounded-xl border border-hairline">
            <div className="flex items-center gap-1 pr-2">
              <button type="button" aria-expanded={on} onClick={() => setOpen((o) => (on ? o.filter((k) => k !== p.key) : [...o, p.key]))} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-4 py-3.5 text-left sm:px-5">
                <p.icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="text-sm font-semibold">{p.label}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{on ? "" : !text || text.startsWith("0 ") ? "Nothing yet" : text}</span>
                <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", on && "rotate-180")} />
              </button>
              <Tooltip>
                <TooltipTrigger asChild><Button type="button" size="icon-sm" variant="ghost" aria-label={`Take ${p.label.toLowerCase()} off this plan`} className="text-muted-foreground" onClick={() => remove(p)}><Trash2 /></Button></TooltipTrigger>
                <TooltipContent>Take off this plan</TooltipContent>
              </Tooltip>
            </div>
            {on ? (
              <div className="px-4 pb-4 sm:px-5 sm:pb-5">
                {p.key === "meals" ? <Meals meals={d.meals!} onChange={(meals) => edit({ meals })} />
                  : p.key === "foods" ? <Foods foods={d.foods!} onChange={(foods) => edit({ foods })} />
                    : p.key === "content" ? <Content ids={d.content!} onChange={(content) => edit({ content })} library={library} />
                      : (
                        <>
                          <Input type="url" aria-label="Link to your own plan" value={d.link} autoFocus={!d.link} onChange={(e) => edit({ link: e.target.value })} placeholder="https://" className="h-9" />
                          <p className="mt-1.5 text-xs text-muted-foreground">Check it’s set so anyone with the link can view it.</p>
                        </>
                      )}
              </div>
            ) : null}
          </section>
        )
      })}

      {left.length ? (
        <section aria-labelledby="add-parts" className="mt-3">
          <h2 id="add-parts" className="text-sm font-semibold">{left.length === PARTS.length ? "Add to this plan" : "Add more"}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Optional. Clients only see what you add.</p>
          <ul className="mt-3 grid grid-cols-2 gap-3 @2xl:grid-cols-4">
            {left.map((p) => (
              <li key={p.key}>
                <button type="button" onClick={() => add(p)} className="group flex h-full w-full flex-col overflow-hidden rounded-xl border border-hairline text-left transition-colors hover:border-foreground/30">
                  <span className="block w-full border-b border-hairline">{p.art}</span>
                  <span className="flex w-full flex-1 items-start gap-2 p-3">
                    <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{p.label}</span><span className="mt-0.5 block text-xs text-pretty text-muted-foreground">{p.hint}</span></span>
                    <Plus className="mt-0.5 size-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  )
}

const AddRow = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => <Button type="button" size="sm" variant="ghost" className="mt-1 -ml-2 justify-self-start text-muted-foreground" onClick={onClick}><Plus /> {children}</Button>
/** Reads like the client's list, and is typed into directly. */
const BARE = "min-h-0 rounded-none border-0 bg-transparent px-0 py-0 shadow-none focus-visible:ring-0 dark:bg-transparent"
const ROW = "flex items-start gap-1 py-2 pr-1 pl-3 focus-within:bg-muted/40"

const MEAL_EG = { breakfast: "Porridge with berries and seeds", lunch: "Lentil soup and wholemeal toast", dinner: "Baked salmon, potatoes and greens", snacks: "A handful of nuts" }

function Meals({ meals, onChange }: { meals: NonNullable<PlanDraft["meals"]>; onChange: (m: NonNullable<PlanDraft["meals"]>) => void }) {
  return (
    <div className="grid items-start gap-x-4 gap-y-5 @xl:grid-cols-2">
      {MEALS.map((m) => {
        const list = meals[m.value]
        const change = (next: string[]) => onChange({ ...meals, [m.value]: next })
        return (
          <div key={m.value}>
            <p className="mb-1.5 text-sm font-medium">{m.label}</p>
            {list.length ? (
              <ul className="divide-y divide-hairline overflow-hidden rounded-lg border border-hairline">
                {list.map((o, i) => (
                  <li key={i} className={ROW}>
                    <Textarea
                      rows={1} value={o} maxLength={300} aria-label={`${m.label} option ${i + 1}`} placeholder={i ? "Another option" : MEAL_EG[m.value]} autoFocus={!o && i > 0} className={cn(BARE, "resize-none py-1")}
                      onChange={(e) => change(list.map((x, j) => (j === i ? e.target.value.replace(/\n/g, " ") : x)))}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (o.trim() && i === list.length - 1 && list.length < 10) change([...list, ""]) } }}
                    />
                    <RemoveButton label={`Remove option ${i + 1}`} onClick={() => change(list.filter((_, j) => j !== i))} />
                  </li>
                ))}
              </ul>
            ) : null}
            {list.length < 10 ? <AddRow onClick={() => change([...list, ""])}>{list.length ? "Another option" : "Add an option"}</AddRow> : null}
          </div>
        )
      })}
    </div>
  )
}

const IDEAS: Record<keyof NonNullable<PlanDraft["foods"]>, string[]> = {
  more: ["Vegetables", "Beans and lentils", "Oily fish", "Wholegrains"], limit: ["Sugary drinks", "Processed meat", "Alcohol"], avoid: [],
}

function Foods({ foods, onChange }: { foods: NonNullable<PlanDraft["foods"]>; onChange: (f: NonNullable<PlanDraft["foods"]>) => void }) {
  return (
    <div className="grid items-start gap-x-4 gap-y-5 @2xl:grid-cols-3">
      {FOOD_LISTS.map((l) => {
        const list = foods[l.value]
        const change = (next: FoodLine[]) => onChange({ ...foods, [l.value]: next })
        const ideas = IDEAS[l.value].filter((name) => !list.some((f) => f.name.trim().toLowerCase() === name.toLowerCase()))
        const set = (i: number, v: Partial<FoodLine>) => change(list.map((x, j) => (j === i ? { ...x, ...v } : x)))
        return (
          <div key={l.value}>
            <p className="mb-1.5 text-sm font-medium">{l.label}</p>
            {list.length ? (
              <ul className="divide-y divide-hairline overflow-hidden rounded-lg border border-hairline">
                {list.map((f, i) => (
                  <li key={i} className={ROW}>
                    <div className="grid min-w-0 flex-1 gap-0.5">
                      <Input value={f.name} maxLength={120} aria-label={`${l.label}: food`} placeholder={l.add} autoFocus={!f.name} onChange={(e) => set(i, { name: e.target.value })} className={cn(BARE, "h-6 font-medium")} onKeyDown={(e) => { if (e.key === "Enter" && f.name.trim() && i === list.length - 1) { e.preventDefault(); change([...list, { name: "" }]) } }} />
                      <Textarea rows={1} value={f.note ?? ""} maxLength={200} aria-label={`${l.label}: how much, or a swap`} placeholder="How much, or a swap" onChange={(e) => set(i, { note: e.target.value.replace(/\n/g, " ") })} className={cn(BARE, "resize-none text-muted-foreground")} />
                    </div>
                    <RemoveButton label={`Remove ${f.name || "this"}`} onClick={() => change(list.filter((_, j) => j !== i))} />
                  </li>
                ))}
              </ul>
            ) : null}
            {ideas.length ? (
              <div className={cn("mb-1 flex flex-wrap gap-1.5", list.length > 0 && "mt-2")}>{ideas.map((name) => <Chip key={name} active={false} onClick={() => change([...list, { name }])}><span className="inline-flex items-center gap-1"><Plus className="size-3 text-muted-foreground" />{name}</span></Chip>)}</div>
            ) : null}
            <AddRow onClick={() => change([...list, { name: "" }])}>Add a food</AddRow>
          </div>
        )
      })}
    </div>
  )
}

const COVERS = new Map(GUIDES.map((g) => [guideId(g.slug), g.slug]))

function Content({ ids, onChange, library }: { ids: string[]; onChange: (ids: string[]) => void; library: Reading }) {
  const [picking, setPicking] = useState(false)
  const known = ids.flatMap((id) => library.find((l) => l.id === id) ?? [])
  return (
    <>
      {known.length ? (
        <ul className="mb-3 divide-y divide-hairline rounded-lg border border-hairline">
          {known.map((l) => (
            <li key={l.id} className="flex items-center gap-3 p-2 text-sm">
              {COVERS.has(l.id) ? <img src={`/guides/${COVERS.get(l.id)}.svg`} alt="" className="h-9 w-14 shrink-0 rounded-md object-cover" /> : <span className="grid h-9 w-14 shrink-0 place-items-center rounded-md bg-muted"><BookOpen className="size-4 text-muted-foreground" /></span>}
              <span className="min-w-0 flex-1"><span className="block truncate font-medium">{l.title}</span><span className="block text-xs text-muted-foreground">{l.practice ? "Practice guide" : "Yours"}</span></span>
              <RemoveButton label={`Remove ${l.title}`} onClick={() => onChange(ids.filter((x) => x !== l.id))} />
            </li>
          ))}
        </ul>
      ) : <p className="mb-3 text-sm text-muted-foreground">Send them one of our guides, or anything from your own content.</p>}
      <Button type="button" size="sm" variant="outline" onClick={() => setPicking(true)}><Library /> Choose from Content</Button>
      {picking ? (
        <PickDialog
          title="Add guides and documents" description="From your content library, and Practice’s guides." search="Search content" verb="Add" empty={null}
          options={library.filter((l) => !ids.includes(l.id)).map((l) => ({ id: l.id, name: l.title, note: l.practice ? "Practice guide" : undefined }))}
          onPick={async (more) => onChange([...ids, ...more].slice(0, 20))} onClose={() => setPicking(false)}
        />
      ) : null}
    </>
  )
}
