import { PracticeGlyph } from "@/components/practice-glyph"
import { cn } from "@/lib/utils"

/** Marks content as Practice's, so it isn't mistaken for something the coach added. */
export function PracticeLabel({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-foreground", className)}>
      <PracticeGlyph className="h-2.5" /> Practice
    </span>
  )
}
