"use client"

import { useState } from "react"
import { BadgeCheck } from "lucide-react"

/** The tick after a verified coach's name. Hover, tap or focus it to see what it means. */
export function VerifiedTick({ at }: { at: string }) {
  const [open, setOpen] = useState(false)
  const label = `Verified by Practice, ${new Date(at).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}`
  return (
    // As tall as the name's line and centred in it, so it sits level with the name in any of the profile fonts.
    <span className="relative inline-flex h-[1lh] items-center align-top">
      <button
        type="button"
        aria-label={label}
        className="inline-flex rounded-full text-[#1d9bf0] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--pp-accent)]"
        onClick={() => setOpen(true)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      >
        <BadgeCheck className="size-[18px] fill-current stroke-[var(--pp-card)]" />
      </button>
      {open ? (
        // Above the tick, pointing down at it, like the app's other tooltips.
        <span role="tooltip" className="absolute bottom-full left-1/2 z-10 mb-0.5 -translate-x-1/2 rounded-md bg-[#1f1e1c] px-3 py-1.5 text-xs/[1.4] font-medium whitespace-nowrap text-white shadow-md animate-in fade-in-0 zoom-in-95">
          {label}
          <span aria-hidden className="absolute top-full left-1/2 size-2.5 -translate-x-1/2 -translate-y-[calc(50%+1px)] rotate-45 rounded-[2px] bg-[#1f1e1c]" />
        </span>
      ) : null}
    </span>
  )
}
