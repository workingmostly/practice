"use client"

import { Button } from "@/components/ui/button"
import { useHidden } from "@/lib/use-hidden"
import { cn } from "@/lib/utils"
import { HIDDEN_EXTRAS } from "@/lib/layout-hints"
import { DOTTED_PAPER } from "@/lib/paper"

/** Things worth setting up that nobody has to, shown once the essentials are done. Hidden for good on this device if they say so. */
export function OptionalSetup({ practice, done, total, meter, children }: { practice: string; done: number; total: number; meter: React.ReactNode; children: React.ReactNode }) {
  const { shown, hide } = useHidden(`${HIDDEN_EXTRAS}${practice}`)
  if (!shown) return null
  return (
    <section className={cn("rounded-xl border border-hairline p-4", DOTTED_PAPER)}>
      <div className="flex items-center gap-4">
        {meter}
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">Optional extras</h2>
          <p className="text-sm text-muted-foreground">{done} of {total} done. Get more out of Practice, whenever suits you.</p>
        </div>
        <Button size="sm" variant="ghost" className="self-start" onClick={hide} aria-label="Hide optional extras">Hide</Button>
      </div>
      {children}
    </section>
  )
}
