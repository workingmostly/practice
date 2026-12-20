import { cn } from "@/lib/utils"

// The same green as the editor's "Your profile is live" dot (Tailwind's emerald-500).
const GREEN = "var(--color-emerald-500, #00bc7d)"

/**
 * A green dot with a ring that pulses out from it, like a "live" light. Still when it's off, and
 * still for anyone who has asked their device for less motion.
 */
export function AcceptingDot({ on = true, className }: { on?: boolean; className?: string }) {
  return (
    <span className={cn("relative grid size-4 shrink-0 place-items-center", className)} aria-hidden>
      {on ? <span className="absolute size-2 animate-ping rounded-full opacity-60 [animation-duration:1.6s] motion-reduce:hidden" style={{ background: GREEN }} /> : null}
      <span className="relative size-2 rounded-full transition-colors" style={{ background: on ? GREEN : "var(--muted-foreground)" }} />
    </span>
  )
}

/** The profile's "Taking clients" badge, in a green that reads on light and Night pages alike. */
export function AcceptingBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full py-[3px] pr-2.5 pl-1.5 text-xs/[1.4] font-medium"
      style={{
        background: `color-mix(in oklab, ${GREEN} 18%, var(--pp-card))`,
        color: `color-mix(in oklab, ${GREEN} 82%, var(--pp-ink))`,
        boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${GREEN} 42%, var(--pp-card))`,
      }}
    >
      <AcceptingDot />
      Taking clients
    </span>
  )
}
