import { PracticeLogo } from "@practice/brand/logo"
import { cn } from "@/lib/utils"

/** Practice's sand, for marks like Pro. In dark mode it's the text that's sand, on a faint tint of it, so it doesn't glare. */
export const SAND = "border border-[#CDBFA8] bg-[#ECE3D4] text-[#111111] dark:border-[#ECE3D4]/20 dark:bg-[#ECE3D4]/10 dark:text-[#ECE3D4]"

/** The mark of Pro, wherever it's named: Practice's logo on sand. */
export function ProBadge({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium", SAND, className)}>
      <PracticeLogo className="h-2 w-auto" />Pro
    </span>
  )
}
