import { inLibrary } from "@/lib/supplements"
import { cn } from "@/lib/utils"

/** A supplement's drawing on a soft tile. The coach's own share a capsule. */
export function SupplementIcon({ id, className }: { id: string; className?: string }) {
  return (
    <span aria-hidden className={cn("supplement-icon grid size-10 shrink-0 place-items-center rounded-[27%] bg-[#f1efea] ring-1 ring-black/[.07] ring-inset dark:bg-accent dark:ring-white/10", className)}>
      <svg className="size-[76%]"><use href={`/icons/supplements.svg#${inLibrary(id) ? id : "custom"}`} /></svg>
    </span>
  )
}
