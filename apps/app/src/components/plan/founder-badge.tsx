"use client"

import { useState } from "react"
import { Medal, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useHidden } from "@/lib/use-hidden"
import { cn } from "@/lib/utils"
import { SAND } from "./pro-badge"

/** A small medal beside a founding coach's name in the practice menu. Hovering says what it is, and so does tapping, for phones. */
export function FounderMedal() {
  const [open, setOpen] = useState(false)
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        {/* A click normally closes a tooltip; here it opens it. */}
        <button type="button" tabIndex={-1} aria-label="Founding coach" onClick={(e) => { e.preventDefault(); setOpen(true) }}
          className={cn("relative grid size-5 shrink-0 place-items-center rounded-full outline-none after:absolute after:-inset-2", SAND)}>
          <Medal aria-hidden className="size-3" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>Founding coach. Thanks for being here early.</TooltipContent>
    </Tooltip>
  )
}

/**
 * On Home until they close it: a thank you to a founding coach. After that, the medal in the practice menu is what's left.
 * `children` wait their turn: they show once it's closed, so Home never opens with two notes at once.
 */
export function FounderThanks({ practice, children }: { practice: string; children?: React.ReactNode }) {
  const { shown, dismiss } = useHidden(`practice:founder-thanked:${practice}`)
  if (!shown) return children
  return (
    <section className="flex items-center gap-3.5 rounded-xl border border-hairline bg-muted/40 p-4">
      <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-full", SAND)}><Medal className="size-[18px]" /></span>
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-semibold">You&apos;re a founding coach</h2>
        <p className="text-sm text-muted-foreground">Thank you for being one of the first on Practice, and for helping to shape it.</p>
      </div>
      <Button size="icon-sm" variant="ghost" className="self-start" onClick={dismiss} aria-label="Close"><X /></Button>
    </section>
  )
}
