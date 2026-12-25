"use client"

import { useEffect, useState, useSyncExternalStore, useTransition } from "react"
import { ArrowUpRight, ChevronLeft, ChevronRight, Loader2, Plus, X } from "lucide-react"
import { toast } from "sonner"
import { addFood, getNutritionDay, removeFood } from "@/app/n/[token]/actions"
import { MySupplements } from "@/components/supplements/my-supplements"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DAYS_BACK, MEALS, caloriesFrom, localDay, shiftDay, total, type Food, type Meal, type SharedNutrition } from "@/lib/nutrition"
import { cn } from "@/lib/utils"

const isClient = () => true
const subscribeNoop = () => () => {}
const num = (n: number) => Math.round(n).toLocaleString("en-GB")

/** The client's food diary. Mounts only in the browser, which is what knows what day it is for them. */
export function FoodDiary(props: { token: string; initial: SharedNutrition }) {
  const ready = useSyncExternalStore(subscribeNoop, isClient, () => false)
  return (
    <div className="flex min-h-dvh flex-col bg-sidebar md:items-center md:py-6" style={{ "--diary-accent": props.initial.practice.accent } as React.CSSProperties}>
      <div className="flex w-full flex-1 flex-col bg-background md:h-[min(860px,calc(100dvh-3rem))] md:max-w-md md:flex-none md:overflow-y-auto md:rounded-[28px] md:shadow-pane">
        {ready ? <Diary {...props} /> : <div className="flex-1" />}
      </div>
    </div>
  )
}

function Diary({ token, initial }: { token: string; initial: SharedNutrition }) {
  const [today, setToday] = useState(() => localDay(new Date()))
  const [data, setData] = useState(initial)
  const [adding, setAdding] = useState<Meal | null>(null)
  const [pending, start] = useTransition()

  const open = (day: string) => start(async () => {
    const res = await getNutritionDay(token, day)
    if (res.data) setData(res.data)
    else toast.error(res.error)
  })

  // The page was drawn on the server's date. Follow theirs, and move on if it's left open past midnight.
  useEffect(() => {
    const check = () => {
      const now = localDay(new Date())
      if (document.visibilityState !== "visible") return
      setToday(now)
      if (now !== today || data.day > now) open(now)
    }
    const t = setTimeout(() => { if (initial.day !== localDay(new Date())) open(localDay(new Date())) }, 0)
    document.addEventListener("visibilitychange", check)
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", check) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today])

  const { plan, entries, day } = data
  const eaten = total(entries)

  // Only supplements: nothing changes from day to day, so there's no diary.
  if (!plan) {
    return (
      <div className="px-5 pt-[max(env(safe-area-inset-top),20px)] pb-[max(env(safe-area-inset-bottom),28px)]">
        <p className="text-sm text-muted-foreground">{data.practice.name}</p>
        <h1 className="mt-1 mb-4 text-2xl font-semibold tracking-tight">{data.client ? `${data.client}’s supplements` : "Your supplements"}</h1>
        {data.supplements ? <MySupplements token={token} supplements={data.supplements} /> : null}
      </div>
    )
  }

  return (
    <div className="px-5 pt-[max(env(safe-area-inset-top),20px)] pb-[max(env(safe-area-inset-bottom),28px)]">
      <p className="text-sm text-muted-foreground">{data.client ? `${data.client}’s nutrition` : "Your nutrition"} · {data.practice.name}</p>
      <div className="mt-1 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{dayLabel(day, today)}</h1>
        <div className="flex items-center">
          {pending ? <Loader2 className="mr-1 size-4 animate-spin text-muted-foreground" /> : null}
          <Button size="icon" variant="ghost" aria-label="Day before" disabled={pending || day <= shiftDay(today, -DAYS_BACK)} onClick={() => open(shiftDay(day, -1))}><ChevronLeft /></Button>
          <Button size="icon" variant="ghost" aria-label="Day after" disabled={pending || day >= today} onClick={() => open(shiftDay(day, 1))}><ChevronRight /></Button>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-hairline p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p><span className="text-3xl font-semibold tracking-tight tabular-nums">{num(eaten.calories)}</span> <span className="text-sm text-muted-foreground">{plan.calories ? `of ${num(plan.calories)} kcal` : "kcal"}</span></p>
          {plan.calories ? <p className="text-sm font-medium tabular-nums">{left(eaten.calories, plan.calories, "")}</p> : null}
        </div>
        {plan.calories ? <Bar value={eaten.calories} of={plan.calories} label="Calories" className="mt-3 h-2.5" /> : null}
        <div className="mt-4 grid grid-cols-3 gap-4">
          {([["Protein", eaten.protein_g, plan.protein_g], ["Carbs", eaten.carbs_g, plan.carbs_g], ["Fat", eaten.fat_g, plan.fat_g]] as const).map(([label, got, target]) => (
            <div key={label}>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-0.5 text-sm font-medium tabular-nums">{num(got)}{target ? <span className="font-normal text-muted-foreground"> / {target}g</span> : "g"}</p>
              {target ? <Bar value={got} of={target} label={label} className="mt-1.5 h-1.5" /> : null}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-5">
        {MEALS.map((m) => {
          const foods = entries.filter((e) => e.meal === m.value)
          return (
            <section key={m.value}>
              <div className="flex h-9 items-center justify-between">
                <h2 className="text-sm font-semibold">{m.label}{foods.length ? <span className="ml-2 font-normal text-muted-foreground tabular-nums">{num(total(foods).calories)} kcal</span> : null}</h2>
                <Button size="sm" variant="ghost" aria-label={`Add to ${m.label.toLowerCase()}`} disabled={pending} onClick={() => setAdding(m.value)}><Plus /> Add</Button>
              </div>
              {foods.length ? (
                <ul className="mt-1 divide-y divide-hairline rounded-xl border border-hairline">
                  {foods.map((f) => (
                    <li key={f.id} className="flex items-center gap-2 py-1.5 pr-1.5 pl-3.5">
                      <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{f.name}</p><Detail food={f} /></div>
                      <span className="shrink-0 text-sm tabular-nums">{num(f.calories)}</span>
                      <Button
                        size="icon" variant="ghost" aria-label={`Remove ${f.name}`} className="text-muted-foreground" disabled={pending}
                        onClick={() => start(async () => {
                          const res = await removeFood(token, day, f.id)
                          if (res.data) setData(res.data)
                          else toast.error(res.error)
                        })}
                      ><X /></Button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          )
        })}
      </div>

      {data.supplements ? (
        <div className="mt-8">
          <h2 className="mb-2 text-sm font-semibold">Supplements</h2>
          <MySupplements token={token} supplements={data.supplements} />
        </div>
      ) : null}

      {plan.notes || plan.link_url ? (
        <section className="mt-8 rounded-2xl bg-muted/50 p-4">
          <h2 className="text-sm font-semibold">From your coach</h2>
          {plan.notes ? <p className="mt-1.5 text-sm whitespace-pre-line text-muted-foreground">{plan.notes}</p> : null}
          {plan.link_url ? <Button asChild variant="outline" size="sm" className="mt-3"><a href={plan.link_url} target="_blank" rel="noreferrer">Open your full plan <ArrowUpRight /></a></Button> : null}
        </section>
      ) : null}

      <Dialog open={adding !== null} onOpenChange={(o) => { if (!o) setAdding(null) }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          {adding ? <AddFood key={adding} token={token} day={day} meal={adding} recent={data.recent} onAdded={(d) => { setData(d); setAdding(null) }} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function AddFood({ token, day, meal, recent, onAdded }: { token: string; day: string; meal: Meal; recent: Food[]; onAdded: (d: SharedNutrition) => void }) {
  const [f, setF] = useState({ name: "", calories: "", protein_g: "", carbs_g: "", fat_g: "" })
  const [pending, start] = useTransition()
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF((x) => ({ ...x, [k]: k === "name" ? e.target.value : e.target.value.replace(",", ".").replace(k === "calories" ? /\D/g : /[^\d.]/g, "").slice(0, 6) }))
  const n = (s: string) => (s.trim() && Number.isFinite(Number(s)) ? Number(s) : null)
  const macros = { protein_g: n(f.protein_g), carbs_g: n(f.carbs_g), fat_g: n(f.fat_g) }
  const worked = caloriesFrom(macros)
  const calories = n(f.calories) ?? (worked || null)
  const q = f.name.trim().toLowerCase()
  const again = recent.filter((r) => r.name.toLowerCase().includes(q)).slice(0, 6)

  const add = (food: Food) => start(async () => {
    const res = await addFood(token, day, { ...food, meal })
    if (res.data) onAdded(res.data)
    else toast.error(res.error)
  })

  return (
    <>
      <DialogHeader>
        <DialogTitle>Add to {MEALS.find((m) => m.value === meal)!.label.toLowerCase()}</DialogTitle>
        <DialogDescription className="sr-only">What you ate, with its calories and macros.</DialogDescription>
      </DialogHeader>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (q && calories !== null) add({ name: f.name.trim(), calories, ...macros }) }}>
        <div className="grid gap-1.5">
          <Label htmlFor="food">What did you eat?</Label>
          <Input id="food" autoFocus autoComplete="off" maxLength={120} value={f.name} onChange={set("name")} placeholder="Chicken and rice" />
        </div>
        {again.length ? (
          <div>
            <p className="text-xs text-muted-foreground">Add again</p>
            <ul className="mt-1 divide-y divide-hairline rounded-xl border border-hairline">
              {again.map((r) => (
                <li key={r.name}>
                  <button type="button" disabled={pending} onClick={() => add(r)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted/50 disabled:opacity-50">
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{r.name}</span><Detail food={r} /></span>
                    <span className="text-sm tabular-nums">{num(r.calories)}</span>
                    <Plus className="size-4 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="grid grid-cols-4 gap-2">
          {([["calories", "Calories"], ["protein_g", "Protein (g)"], ["carbs_g", "Carbs (g)"], ["fat_g", "Fat (g)"]] as const).map(([k, label]) => (
            <div key={k} className="grid gap-1.5">
              <Label htmlFor={k} className="text-xs whitespace-nowrap">{label}</Label>
              <Input id={k} inputMode={k === "calories" ? "numeric" : "decimal"} autoComplete="off" value={f[k]} onChange={set(k)} placeholder={k === "calories" && worked ? String(worked) : "–"} />
            </div>
          ))}
        </div>
        <Button type="submit" size="lg" disabled={pending || !q || calories === null}>{pending ? <Loader2 className="animate-spin" /> : null} Add</Button>
      </form>
    </>
  )
}

function Detail({ food }: { food: Food }) {
  const bits = [["protein", food.protein_g], ["carbs", food.carbs_g], ["fat", food.fat_g]].filter(([, v]) => v != null).map(([k, v]) => `${v}g ${k}`)
  return bits.length ? <span className="block truncate text-xs text-muted-foreground tabular-nums">{bits.join(" · ")}</span> : null
}

function Bar({ value, of, label, className }: { value: number; of: number; label: string; className?: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={of} aria-valuenow={Math.min(value, of)} className={cn("overflow-hidden rounded-full bg-muted", className)}>
      <div className="h-full rounded-full bg-[var(--diary-accent)] transition-[width] duration-300" style={{ width: `${Math.min(100, (value / of) * 100)}%` }} />
    </div>
  )
}

const left = (got: number, target: number, unit: string) => (got <= target ? `${num(target - got)}${unit} left` : `${num(got - target)}${unit} over`)

function dayLabel(day: string, today: string) {
  if (day === today) return "Today"
  if (day === shiftDay(today, -1)) return "Yesterday"
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" })
}
