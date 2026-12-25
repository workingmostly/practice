"use client"

import { useEffect, useState, useSyncExternalStore, useTransition } from "react"
import { ChevronLeft, ChevronRight, Loader2, Plus, X } from "lucide-react"
import { toast } from "sonner"
import { addFood, getNutritionDay, removeFood } from "@/app/n/[token]/actions"
import { MySupplements } from "@/components/supplements/my-supplements"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { amount, nutrient, sumOf, type Target } from "@/lib/nutrients"
import { DAYS_BACK, MEALS, feelingText, localDay, shiftDay, total, type Food, type FoodEntry, type Meal, type SharedNutrition } from "@/lib/nutrition"
import { toExtras } from "@/lib/plan-extras"
import { cn } from "@/lib/utils"
import { AddDetailedFood } from "./add-detailed-food"
import { MealFeeling } from "./meal-feeling"
import { FromCoach, MyPlan } from "./my-plan"
import { TypedFood } from "./typed-food"

const isClient = () => true
const subscribeNoop = () => () => {}
const num = (n: number | null) => (n === null ? "–" : Math.round(n).toLocaleString("en-GB"))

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
  const [feeling, setFeeling] = useState<Meal | null>(null)
  const [view, setView] = useState("diary")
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
  const extras = toExtras(plan?.extras)
  const documents = data.documents ?? []
  const hidden = Boolean(extras.hide_numbers)
  // Plans with something to read get a page for it. The rest stay as one.
  const readable = Boolean(extras.meals || extras.foods || documents.length)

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
      {readable ? (
        <Tabs value={view} onValueChange={setView} className="mt-3 mb-4">
          <TabsList className="w-full"><TabsTrigger value="diary">Diary</TabsTrigger><TabsTrigger value="plan">My plan</TabsTrigger></TabsList>
        </Tabs>
      ) : null}
      {readable && view === "plan" ? (
        <>
          <h1 className="text-2xl font-semibold tracking-tight">{plan.name}</h1>
          <MyPlan extras={extras} documents={documents} notes={plan.notes} link={plan.link_url} />
        </>
      ) : (<>
      <div className="mt-1 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{dayLabel(day, today)}</h1>
        <div className="flex items-center">
          {pending ? <Loader2 className="mr-1 size-4 animate-spin text-muted-foreground" /> : null}
          <Button size="icon" variant="ghost" aria-label="Day before" disabled={pending || day <= shiftDay(today, -DAYS_BACK)} onClick={() => open(shiftDay(day, -1))}><ChevronLeft /></Button>
          <Button size="icon" variant="ghost" aria-label="Day after" disabled={pending || day >= today} onClick={() => open(shiftDay(day, 1))}><ChevronRight /></Button>
        </div>
      </div>

      {hidden ? null : (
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
        {extras.targets ? <MoreTargets targets={extras.targets} entries={entries} /> : null}
      </div>
      )}

      <div className="mt-6 grid gap-5">
        {MEALS.map((m) => {
          const foods = entries.filter((e) => e.meal === m.value)
          const felt = data.feelings?.find((x) => x.meal === m.value)
          return (
            <section key={m.value} className="min-w-0">
              <div className="flex h-9 items-center justify-between">
                <h2 className="text-sm font-semibold">{m.label}{foods.length && !hidden ? <span className="ml-2 font-normal text-muted-foreground tabular-nums">{num(total(foods).calories)} kcal</span> : null}</h2>
                <Button size="sm" variant="ghost" aria-label={`Add to ${m.label.toLowerCase()}`} disabled={pending} onClick={() => setAdding(m.value)}><Plus /> Add</Button>
              </div>
              {foods.length ? (
                <ul className="mt-1 divide-y divide-hairline rounded-xl border border-hairline">
                  {foods.map((f) => (
                    <li key={f.id} className="flex items-center gap-2 py-1.5 pr-1.5 pl-3.5">
                      <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{f.name}</p><Detail food={f} /></div>
                      {hidden ? null : <span className="shrink-0 text-sm tabular-nums">{num(f.calories)}</span>}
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
              {extras.detailed && (foods.length || felt) ? (
                <button type="button" disabled={pending} onClick={() => setFeeling(m.value)} className="mt-1.5 block w-full rounded-md px-1 py-0.5 text-left text-sm text-muted-foreground hover:text-foreground">
                  {felt ? [feelingText(felt), felt.note].filter(Boolean).join(". ") : "How did you feel?"}
                </button>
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

      {!readable && (plan.notes || plan.link_url) ? <div className="mt-8"><FromCoach notes={plan.notes} link={plan.link_url} /></div> : null}
      {extras.detailed ? <p className="mt-8 text-xs text-pretty text-muted-foreground">Contains public sector information licensed under the Open Government Licence v3.0: McCance and Widdowson’s Composition of Foods Integrated Dataset 2021.</p> : null}
      </>)}

      <Dialog open={adding !== null} onOpenChange={(o) => { if (!o) setAdding(null) }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          {adding && extras.detailed ? (
            <AddDetailedFood key={adding} token={token} day={day} meal={adding} recent={data.recent} hidden={hidden} targets={extras.targets ?? []} onAdded={(d) => { setData(d); setAdding(null) }} />
          ) : adding ? <AddFood key={adding} token={token} day={day} meal={adding} recent={data.recent} onAdded={(d) => { setData(d); setAdding(null) }} /> : null}
        </DialogContent>
      </Dialog>
      <Dialog open={feeling !== null} onOpenChange={(o) => { if (!o) setFeeling(null) }}>
        <DialogContent className="sm:max-w-md">
          {feeling ? <MealFeeling key={feeling} token={token} day={day} meal={feeling} was={data.feelings?.find((x) => x.meal === feeling)} onSaved={(d) => { setData(d); setFeeling(null) }} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** Anything the coach has asked for past macros. Foods nobody has the figures for are counted, not guessed. */
function MoreTargets({ targets, entries }: { targets: Target[]; entries: FoodEntry[] }) {
  return (
    <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-hairline pt-4">
      {targets.map((t) => {
        const { label, unit } = nutrient(t.n)
        const { total: got, known, of } = sumOf(entries, t.n)
        const goal = t.min ?? t.max ?? 0
        const over = t.max != null && got > t.max
        return (
          <div key={t.n}>
            <p className="text-xs text-muted-foreground">{label}{t.min == null ? ", up to" : ""}</p>
            <p className="mt-0.5 text-sm font-medium tabular-nums">{amount(got, "")}<span className="font-normal text-muted-foreground"> / {amount(goal, "")}{t.min != null && t.max != null ? ` to ${amount(t.max, "")}` : ""}{unit}</span>{over ? <span className="font-normal text-muted-foreground"> · over</span> : null}</p>
            {goal ? <Bar value={got} of={goal} label={label} className="mt-1.5 h-1.5" /> : null}
            {known < of ? <p className="mt-1 text-xs text-muted-foreground">Known for {known} of {of} foods</p> : null}
          </div>
        )
      })}
    </div>
  )
}

function AddFood({ token, day, meal, recent, onAdded }: { token: string; day: string; meal: Meal; recent: Food[]; onAdded: (d: SharedNutrition) => void }) {
  const [pending, start] = useTransition()
  const add = (f: Food) => start(async () => {
    const res = await addFood(token, day, { meal, name: f.name, calories: f.calories, protein_g: f.protein_g, carbs_g: f.carbs_g, fat_g: f.fat_g })
    if (res.data) onAdded(res.data)
    else toast.error(res.error)
  })

  return (
    <>
      <DialogHeader>
        <DialogTitle>Add to {MEALS.find((m) => m.value === meal)!.label.toLowerCase()}</DialogTitle>
        <DialogDescription className="sr-only">What you ate, with its calories and macros.</DialogDescription>
      </DialogHeader>
      <TypedFood pending={pending} onAdd={add}>
        {(q) => {
          const again = recent.filter((r) => r.calories !== null && r.name.toLowerCase().includes(q)).slice(0, 6)
          return again.length ? (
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
          ) : null
        }}
      </TypedFood>
    </>
  )
}

function Detail({ food }: { food: Food }) {
  const bits = [...(food.grams ? [`${food.grams}g`] : []), ...[["protein", food.protein_g], ["carbs", food.carbs_g], ["fat", food.fat_g]].filter(([, v]) => v != null).map(([k, v]) => `${v}g ${k}`)]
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
