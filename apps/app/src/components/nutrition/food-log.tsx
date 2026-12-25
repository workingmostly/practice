"use client"

import { ChevronDown } from "lucide-react"
import { formatDay } from "@/lib/format"
import { MEALS, byDay, feelingText, type Feeling, type FoodEntry } from "@/lib/nutrition"

const num = (n: number | null) => (n === null ? "–" : Math.round(n).toLocaleString("en-GB"))

/** What a client has logged lately, a day at a time against their targets. Open a day to see the food. */
export function FoodLog({ logs, feelings = [], calories, protein }: { logs: (FoodEntry & { day: string })[]; feelings?: (Feeling & { day: string })[]; calories: number | null; protein: number | null }) {
  return (
    <ul className="divide-y divide-hairline rounded-xl border border-hairline text-sm">
      {byDay(logs).map((d) => (
        <li key={d.day}>
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-3.5 py-2.5 hover:bg-muted/50 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1 font-medium">{formatDay(`${d.day}T12:00:00Z`)}</span>
              <span className="text-muted-foreground tabular-nums">{num(d.total.protein_g)}{protein ? ` / ${protein}` : ""}g protein</span>
              <span className="tabular-nums"><span className="font-medium">{num(d.total.calories)}</span><span className="text-muted-foreground">{calories ? ` / ${num(calories)}` : ""} kcal</span></span>
              <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <div className="grid gap-3 border-t border-hairline bg-muted/30 px-3.5 py-3">
              {MEALS.map((m) => {
                const foods = d.foods.filter((f) => f.meal === m.value)
                const felt = feelings.find((f) => f.day === d.day && f.meal === m.value)
                return foods.length || felt ? (
                  <div key={m.value}>
                    <p className="text-xs text-muted-foreground">{m.label}</p>
                    <ul>{foods.map((f) => <li key={f.id} className="flex justify-between gap-3 py-0.5"><span className="truncate">{f.name}{f.grams ? <span className="text-muted-foreground">, {f.grams}g</span> : null}</span><span className="shrink-0 text-muted-foreground tabular-nums">{num(f.calories)} kcal</span></li>)}</ul>
                    {felt ? <p className="mt-1 text-pretty text-muted-foreground">{[feelingText(felt), felt.note].filter(Boolean).join(". ")}</p> : null}
                  </div>
                ) : null
              })}
            </div>
          </details>
        </li>
      ))}
    </ul>
  )
}
