"use client"

import { useEffect, useState, useTransition } from "react"
import { ChevronLeft, ChevronRight, Loader2, Plus, Search } from "lucide-react"
import { toast } from "sonner"
import { addFood, addTableFood, findFoods } from "@/app/n/[token]/actions"
import { Button } from "@/components/ui/button"
import { Chip } from "@/components/ui/chip"
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { FoundFood } from "@/lib/foods"
import { ON_LABELS, type Target } from "@/lib/nutrients"
import { MEALS, type Food, type Meal, type SharedNutrition } from "@/lib/nutrition"
import { TypedFood } from "./typed-food"

/**
 * Adding food in the detailed diary: search, then say how much. Anything that isn't in the food tables can be typed in.
 * With the numbers hidden there's nothing about calories on any of the steps.
 */
export function AddDetailedFood({ token, day, meal, recent, hidden, targets, onAdded }: {
  token: string; day: string; meal: Meal; recent: Food[]; hidden: boolean; targets: Target[]; onAdded: (d: SharedNutrition) => void
}) {
  const [q, setQ] = useState("")
  const [found, setFound] = useState<{ q: string; foods: FoundFood[] }>({ q: "", foods: [] })
  const [picked, setPicked] = useState<FoundFood | null>(null)
  const [grams, setGrams] = useState("")
  const [typing, setTyping] = useState(false)
  const [pending, start] = useTransition()
  const asked = q.trim()

  useEffect(() => {
    if (asked.length < 2) return
    let stale = false
    const t = setTimeout(async () => {
      const foods = await findFoods(asked).catch(() => null)
      if (stale) return
      if (foods) setFound({ q: asked, foods })
      else toast.error("Couldn't search. Check your connection and try again.")
    }, 200)
    return () => { stale = true; clearTimeout(t) }
  }, [asked])

  const log = (send: () => Promise<{ data?: SharedNutrition; error?: string }>) => start(async () => {
    const res = await send()
    if (res.data) onAdded(res.data)
    else toast.error(res.error)
  })
  const again = (f: Food) => log(() => (f.code && f.grams ? addTableFood(token, day, meal, f.code, f.grams) : addFood(token, day, plainFood(f, meal))))
  const where = `Add to ${MEALS.find((m) => m.value === meal)!.label.toLowerCase()}`

  if (typing) {
    const labels = targets.map((t) => t.n).filter((n) => ON_LABELS.includes(n))
    return (
      <>
        <Head title="Type it in" back={() => setTyping(false)} description={hidden ? "What you had, and roughly how much." : "The numbers are on the label."} />
        <TypedFood start={asked} hidden={hidden} extra={labels} pending={pending} onAdd={(f) => log(() => addFood(token, day, plainFood(f, meal)))} />
      </>
    )
  }

  if (picked) {
    const g = Number(grams)
    return (
      <>
        <Head title={picked.name} back={() => setPicked(null)} description="How much did you have?" />
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (g > 0) log(() => addTableFood(token, day, meal, picked.code, g)) }}>
          <div>
            <div className="flex flex-wrap gap-1.5">
              {picked.portions.map((p) => <Chip key={p.label} active={g === p.grams} onClick={() => setGrams(String(p.grams))}>{p.label}</Chip>)}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">These are rough. Weigh it if you want it exact.</p>
          </div>
          <div className="flex items-end justify-between gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="amount">{picked.unit === "ml" ? "Millilitres" : "Grams"}</Label>
              <Input id="amount" autoFocus inputMode="decimal" autoComplete="off" className="w-28" value={grams} onChange={(e) => setGrams(e.target.value.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 6))} />
            </div>
            {hidden || !(g > 0) ? null : <p className="pb-2 text-sm text-muted-foreground tabular-nums"><span className="font-medium text-foreground">{Math.round((picked.calories * g) / 100).toLocaleString("en-GB")}</span> kcal</p>}
          </div>
          <Button type="submit" size="lg" disabled={pending || !(g > 0 && g <= 5000)}>{pending ? <Loader2 className="animate-spin" /> : null} Add</Button>
        </form>
      </>
    )
  }

  const before = recent.filter((r) => (hidden || r.code || r.calories != null) && r.name.toLowerCase().includes(asked.toLowerCase())).slice(0, asked ? 3 : 8)
  const searching = asked.length >= 2 && found.q !== asked
  return (
    <>
      <Head title={where} description="Search for what you ate." />
      <div className="grid gap-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input autoFocus autoComplete="off" aria-label="Search foods" placeholder="Search foods" maxLength={80} value={q} onChange={(e) => setQ(e.target.value)} className="px-9" />
          {searching ? <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" /> : null}
        </div>
        {before.length ? (
          <List title="Add again">
            {before.map((r) => <Row key={r.name} name={r.name} note={r.grams ? `${r.grams}g` : null} end={<Plus />} disabled={pending} onClick={() => again(r)} />)}
          </List>
        ) : null}
        {asked.length >= 2 && found.foods.length ? (
          <List title="Foods">
            {found.foods.map((f) => <Row key={f.code} name={f.name} note={hidden ? null : `${f.calories} kcal per 100${f.unit}`} end={<ChevronRight />} disabled={pending} onClick={() => { setPicked(f); setGrams("") }} />)}
          </List>
        ) : null}
        {asked.length >= 2 && !searching && !found.foods.length ? <p className="text-sm text-muted-foreground">Nothing called “{asked}”. Try a simpler word, like “bread”.</p> : null}
        <Button type="button" variant="outline" onClick={() => setTyping(true)}>Not in the list? Type it in</Button>
      </div>
    </>
  )
}

/** Only what the form takes. Nutrients that nobody knows are left out. */
function plainFood(f: Food, meal: Meal) {
  const known = Object.fromEntries(Object.entries(f.nutrients ?? {}).filter(([k, v]) => v != null && (ON_LABELS as string[]).includes(k))) as Record<string, number>
  return { meal, name: f.name, calories: f.calories, protein_g: f.protein_g, carbs_g: f.carbs_g, fat_g: f.fat_g, ...(Object.keys(known).length ? { nutrients: known } : {}) }
}

function Head({ title, description, back }: { title: string; description: string; back?: () => void }) {
  return (
    <DialogHeader className="text-left">
      <div className="flex items-center gap-1 pr-6">
        {back ? <Button type="button" size="icon-sm" variant="ghost" aria-label="Back" className="-ml-2 shrink-0" onClick={back}><ChevronLeft /></Button> : null}
        <DialogTitle className="leading-snug">{title}</DialogTitle>
      </div>
      <DialogDescription>{description}</DialogDescription>
    </DialogHeader>
  )
}

function List({ title, children }: { title: string; children: React.ReactNode }) {
  return <div><p className="text-xs text-muted-foreground">{title}</p><ul className="mt-1 max-h-72 divide-y divide-hairline overflow-y-auto rounded-xl border border-hairline">{children}</ul></div>
}

function Row({ name, note, end, disabled, onClick }: { name: string; note: string | null; end: React.ReactNode; disabled: boolean; onClick: () => void }) {
  return (
    <li>
      <button type="button" disabled={disabled} onClick={onClick} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted/50 disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground">
        <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{name}</span>{note ? <span className="block text-xs text-muted-foreground tabular-nums">{note}</span> : null}</span>
        {end}
      </button>
    </li>
  )
}

