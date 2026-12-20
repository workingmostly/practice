import { cn } from "@/lib/utils"

/**
 * A figure at the top of a Billing tab. One line for the label and one for the value, never wrapping,
 * so every tab's row of figures is the same height and nothing shifts when switching tabs.
 */
export function StatTile({ label, value, hint, warn }: { label: string; value: string; hint?: string; warn?: boolean }) {
  return (
    <div className="min-w-0 rounded-xl border border-hairline px-4 py-3" title={hint}>
      <div className="truncate text-xs text-muted-foreground">{label}</div>
      <div className={cn("mt-1 truncate text-xl font-semibold tabular-nums", warn && "text-destructive")}>{value}</div>
    </div>
  )
}

/** The row of figures under Billing's tabs: the same place and spacing on every tab. */
export function StatRow({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-3 px-4 pt-5 sm:grid-cols-3 sm:px-6">{children}</div>
}
