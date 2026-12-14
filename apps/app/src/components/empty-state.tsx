import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

/** A friendly empty state: an icon, what this place is for, and the first thing to do. */
export function EmptyState({
  icon: Icon, title, children, actions, className,
}: { icon: LucideIcon; title: string; children?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mx-auto flex max-w-md flex-col items-center px-6 py-16 text-center", className)}>
      <div className="mb-5 grid size-12 place-items-center rounded-2xl border border-hairline bg-muted shadow-card">
        <Icon className="size-5 text-muted-foreground" />
      </div>
      <h2 className="text-base font-semibold">{title}</h2>
      {children ? <div className="mt-1.5 text-sm text-muted-foreground">{children}</div> : null}
      {actions ? <div className="mt-6 flex flex-wrap justify-center gap-2">{actions}</div> : null}
    </div>
  )
}
