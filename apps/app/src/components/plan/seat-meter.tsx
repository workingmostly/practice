import { FREE_CLIENTS, roomFor } from "@/lib/plan"

/**
 * How many seats are taken, as one bar rather than a mark for each, so it reads the same with 3 clients
 * or 300. The words beside it say the same, so it's hidden from screen readers.
 */
export function SeatMeter({ active, reserved = 0, free = FREE_CLIENTS }: { active: number; reserved?: number; free?: number }) {
  return (
    <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full bg-foreground" style={{ width: `${(active / roomFor(active, reserved, free)) * 100}%` }} />
    </div>
  )
}

/** How full the seats are, small enough for a page's top bar. */
export function SeatRing({ active, reserved = 0, free = FREE_CLIENTS }: { active: number; reserved?: number; free?: number }) {
  const full = active / roomFor(active, reserved, free)
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-4 shrink-0 -rotate-90" fill="none" strokeWidth="2.5">
      <circle cx="8" cy="8" r="6" className="stroke-border" />
      {full > 0 ? <circle cx="8" cy="8" r="6" pathLength="100" strokeDasharray={`${full * 100} 100`} className="stroke-foreground" /> : null}
    </svg>
  )
}
