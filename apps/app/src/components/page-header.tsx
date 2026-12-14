import { cn } from "@/lib/utils"

/** The bar at the top of every page inside the pane: title on the left, actions on the right. */
export function PageHeader({
  title, description, actions, children, className,
}: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <header className={cn("sticky top-0 z-20 border-b border-hairline bg-background/95 backdrop-blur", className)}>
      <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[17px] font-semibold tracking-tight">{title}</h1>
          {description ? <p className="truncate text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </header>
  )
}

export function PageBody({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("px-4 py-5 sm:px-6 sm:py-6", className)}>{children}</div>
}
