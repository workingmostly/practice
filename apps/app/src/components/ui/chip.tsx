import { cn } from "@/lib/utils"

/** A small pill to filter a list by, in a row with others. */
export function Chip({ active, subtle, onClick, children }: { active: boolean; subtle?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "h-7 shrink-0 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap transition-colors",
        active ? "border-foreground bg-foreground text-background" : subtle ? "border-transparent bg-muted text-muted-foreground hover:text-foreground" : "border-input hover:border-foreground/30",
      )}
    >
      {children}
    </button>
  )
}
