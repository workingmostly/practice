"use client"

import { Medal } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { SAND } from "./pro-badge"

/** The mark of a coach who joined early, on the same sand as Pro's. */
function FounderMark({ className, short = false }: { className?: string; /** Only the medal on phones, where there's no room for more. */ short?: boolean }) {
  return (
    <span className={cn("inline-flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap", SAND, short && "max-sm:size-6 max-sm:justify-center max-sm:px-0", className)}>
      <Medal aria-hidden className="size-3.5" /><span className={short ? "max-sm:sr-only" : undefined}>Founding coach</span>
    </span>
  )
}

/** On Home, beside the greeting. It opens to say thank you. */
export function FounderBadge() {
  return (
    <Popover>
      <PopoverTrigger className="shrink-0 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <FounderMark short className="transition-colors hover:bg-[#E4D8C4] dark:hover:bg-[#ECE3D4]/15" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 gap-0 p-4">
        <p className="font-medium">Thank you for being here early</p>
        <p className="mt-1 text-sm text-muted-foreground">You&apos;re one of the first coaches on Practice, and you&apos;re helping to shape it.</p>
      </PopoverContent>
    </Popover>
  )
}
