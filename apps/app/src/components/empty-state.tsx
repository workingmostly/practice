import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Every empty state in the app: an icon in a soft tile, what this place is for, and the first thing
 * to do. "page" fills an empty page or tab; "compact" sits inside a card, a panel or a list, like
 * Home's cards and a client's tabs, or when a search or filter finds nothing.
 */
export function EmptyState({
  icon: Icon, title, children, actions, size = "page", className,
}: {
  icon: LucideIcon; title: string; children?: React.ReactNode; actions?: React.ReactNode
  size?: "page" | "compact"; className?: string
}) {
  const compact = size === "compact"
  return (
    <div className={cn("mx-auto flex w-full flex-col items-center text-center", compact ? "max-w-sm px-4 py-8" : "max-w-md px-6 py-16", className)}>
      <div className={cn("grid place-items-center border border-hairline bg-muted shadow-card", compact ? "mb-3 size-10 rounded-xl" : "mb-5 size-12 rounded-2xl")}>
        <Icon className={cn("text-muted-foreground", compact ? "size-[18px]" : "size-5")} />
      </div>
      <h2 className={compact ? "text-sm font-medium" : "text-base font-semibold"}>{title}</h2>
      {children ? <div className="mt-1 text-sm text-muted-foreground">{children}</div> : null}
      {actions ? <div className={cn("flex flex-wrap justify-center gap-2", compact ? "mt-4" : "mt-6")}>{actions}</div> : null}
    </div>
  )
}
