/** Whether something is set up, beside its name: green when it is. The same on Connections and Apps. */
export function StatusBadge({ on, children }: { on: boolean; children: React.ReactNode }) {
  return (
    <span className={on
      ? "rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-normal text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
      : "rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground"}
    >
      {children}
    </span>
  )
}
