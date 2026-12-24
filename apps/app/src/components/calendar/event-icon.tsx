import { cn } from "@/lib/utils"
import type { EventLook } from "./event-kinds"

/** An event's icon in its kind's colour. */
export function EventIcon({ look, className }: { look: EventLook; className?: string }) {
  const Icon = look.icon
  return (
    <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-lg", look.tone, className)}>
      <Icon className="size-[50%]" />
    </span>
  )
}
