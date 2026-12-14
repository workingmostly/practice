import { STATUSES } from "@/lib/clients"
import { cn } from "@/lib/utils"

/** Each client status's colour: a tinted pill with a dot. */
const STYLES: Record<string, { pill: string; dot: string }> = {
  active: { pill: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300", dot: "bg-emerald-500" },
  paused: { pill: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300", dot: "bg-amber-500" },
  lead: { pill: "bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-300", dot: "bg-sky-500" },
  archived: { pill: "bg-muted text-muted-foreground", dot: "bg-muted-foreground/60" },
}

/** A client's status as a coloured pill. Use it wherever a client's status is shown. */
export function StatusPill({ status, className }: { status: string; className?: string }) {
  const style = STYLES[status] ?? STYLES.archived
  const label = STATUSES.find((s) => s.value === status)?.label ?? status
  return (
    <span className={cn("inline-flex h-5 shrink-0 items-center gap-1.5 rounded-full px-2 text-xs font-medium", style.pill, className)}>
      <span className={cn("size-1.5 rounded-full", style.dot)} aria-hidden />
      {label}
    </span>
  )
}
