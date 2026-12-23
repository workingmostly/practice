import { PracticeLogo } from "@practice/brand/logo"
import { cn } from "@/lib/utils"

/** The mark of Pro, wherever it's named: Practice's logo on the sand of the website's main button. */
export function ProBadge({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-full border border-[#CDBFA8] bg-[#ECE3D4] px-2.5 text-xs font-medium text-[#111111]", className)}>
      <PracticeLogo className="h-2 w-auto" />Pro
    </span>
  )
}
