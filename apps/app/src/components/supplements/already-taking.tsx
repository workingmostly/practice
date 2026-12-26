"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { OnNewPlan } from "@/lib/supplements"
import { cn } from "@/lib/utils"

/** Some of the clients getting a plan already take supplements, and so does the plan. The coach says what happens to theirs. */
export function AlreadyTaking({ names, pending, onChoose, onCancel }: { names: string[]; pending: boolean; onChoose: (c: OnNewPlan) => void; onCancel: () => void }) {
  const [choice, setChoice] = useState<OnNewPlan>("keep")
  const one = names.length === 1
  const options: { value: OnNewPlan; title: string; hint: string }[] = [
    { value: "keep", title: `Keep what ${one ? "they take" : "each of them takes"} now`, hint: "The plan’s supplements aren’t added." },
    { value: "add", title: "Add the plan’s as well", hint: "Anything they already take keeps its own dose." },
    { value: "replace", title: "Use the plan’s instead", hint: "What they take now is removed." },
  ]
  return (
    <div className="grid gap-3">
      <div role="radiogroup" aria-label="Their supplements" className="grid gap-2">
        {options.map((o) => (
          <label key={o.value} className={cn("flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50", choice === o.value ? "border-foreground" : "border-hairline hover:border-foreground/30")}>
            <input type="radio" name="already-taking" checked={choice === o.value} onChange={() => setChoice(o.value)} className="sr-only" />
            <span aria-hidden className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border", choice === o.value ? "border-foreground" : "border-input")}>{choice === o.value ? <span className="size-2 rounded-full bg-foreground" /> : null}</span>
            <span><span className="block font-medium">{o.title}</span><span className="mt-0.5 block text-muted-foreground">{o.hint}</span></span>
          </label>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>Cancel</Button>
        <Button type="button" disabled={pending} onClick={() => onChoose(choice)}>{pending ? <Loader2 className="animate-spin" /> : null} Assign plan</Button>
      </div>
    </div>
  )
}

/** "Priya Shah already takes supplements", or how many of them do. */
export const alreadyTitle = (names: string[]) => (names.length === 1 ? `${names[0]} already takes supplements` : `${names.length} of them already take supplements`)
