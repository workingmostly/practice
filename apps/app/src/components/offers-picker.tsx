"use client"

import { Dumbbell, Salad } from "lucide-react"
import { OFFERS, type Offers } from "@/lib/offers"
import { cn } from "@/lib/utils"

const ICONS = { training: [Dumbbell], nutrition: [Salad], both: [Dumbbell, Salad] } as const

/**
 * "What do you coach?": a row per choice, backed by real radio buttons, so it works inside a plain
 * form (onboarding) and as a controlled field (Settings).
 */
export function OffersPicker({
  name = "offers", value, onChange, disabled,
}: { name?: string; value: Offers; onChange: (v: Offers) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label="What you coach" className="grid gap-2">
      {OFFERS.map((o) => {
        const checked = value === o.value
        return (
          <label
            key={o.value}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-xl border bg-background px-3 py-2.5 transition-[border-color,box-shadow]",
              "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
              checked ? "border-foreground shadow-[0_0_0_1px_var(--foreground)]" : "border-input hover:border-foreground/30",
              disabled && "cursor-default opacity-60",
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={checked}
              disabled={disabled}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            <span className={cn("flex w-9 shrink-0 justify-center gap-0.5", checked ? "text-foreground" : "text-muted-foreground")}>
              {ICONS[o.value].map((Icon, i) => <Icon key={i} className="size-4" />)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{o.label}</span>
              <span className="block text-xs text-muted-foreground">{o.description}</span>
            </span>
            <span
              aria-hidden
              className={cn(
                "grid size-4 shrink-0 place-items-center rounded-full border",
                checked ? "border-foreground bg-foreground" : "border-input",
              )}
            >
              {checked ? <span className="size-1.5 rounded-full bg-background" /> : null}
            </span>
          </label>
        )
      })}
    </div>
  )
}
