"use client"

import { Activity, Salad } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { COACHING, type Offer, type Offers } from "@/lib/offers"
import { cn } from "@/lib/utils"

const ICONS = { training: Activity, nutrition: Salad }

/** "What do you coach?": tick everything that applies. Used when they sign up, and in Settings. */
export function OffersPicker({ value, onChange, disabled }: { value: Offers; onChange: (v: Offer[]) => void; disabled?: boolean }) {
  const toggle = (o: Offer) => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])
  return (
    <div className="grid gap-4">
      {COACHING.map((g) => {
        const Icon = ICONS[g.area]
        return (
          <div key={g.area} role="group" aria-labelledby={`coach-${g.area}`}>
            <p id={`coach-${g.area}`} className="mb-1.5 flex items-center gap-2 text-sm font-medium"><Icon className="size-4 text-muted-foreground" />{g.label}</p>
            <ul className="divide-y divide-hairline overflow-hidden rounded-xl border border-input bg-background">
              {g.items.map((i) => (
                <li key={i.value}>
                  <label className={cn("flex items-start gap-3 px-3.5 py-3 transition-colors", disabled ? "opacity-60" : "cursor-pointer hover:bg-muted/40")}>
                    <Checkbox checked={value.includes(i.value)} disabled={disabled} onCheckedChange={() => toggle(i.value)} className="mt-0.5" />
                    <span className="min-w-0"><span className="block text-sm font-medium">{i.label}</span><span className="block text-xs text-pretty text-muted-foreground">{i.description}</span></span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
