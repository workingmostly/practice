import { cn } from "@/lib/utils"

/** A phone showing what a client gets from a plan, beside the plan while it's being written. In the coach's light or dark, as clients get theirs. */
export function ClientPhone({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-muted-foreground">What your client sees</p>
      <div className="rounded-[2rem] border border-hairline bg-sidebar p-2 shadow-card">
        <div data-screen className={cn("max-h-[calc(100dvh-11rem)] overflow-y-auto rounded-[1.5rem] bg-background [scrollbar-width:none]", className)}>{children}</div>
      </div>
    </div>
  )
}
