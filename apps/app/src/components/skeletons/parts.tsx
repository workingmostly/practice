import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/**
 * What a page shows while it loads. Titles, tabs and labels are the real ones, as they're the same for everyone; only what's the
 * coach's own is drawn as a placeholder, in the same place and at the same size, so nothing moves when it arrives. If a page's
 * layout changes, change its skeleton too.
 */

/** A line of text to come, taking up as much height as the text will. Its width comes from `className`. */
export function Line({ size = "sm", className }: { size?: "xs" | "sm" | "base" | "lg" | "xl"; className?: string }) {
  const [box, bar] = { xs: ["h-4", "h-2.5"], sm: ["h-5", "h-3"], base: ["h-6", "h-3.5"], lg: ["h-7", "h-4"], xl: ["h-8", "h-5"] }[size]
  return <span className={cn("flex items-center", box)}><Skeleton className={cn("max-w-full rounded", bar, className)} /></span>
}

/** A field to fill in, empty. */
export const Field = ({ label, className }: { label?: string; className?: string }) => (
  <div className="grid gap-1.5">
    {label ? <span className="text-sm leading-none font-medium">{label}</span> : null}
    <div className={cn("h-8 w-full rounded-lg border border-input dark:bg-input/30", className)} />
  </div>
)

export const Avatar = ({ className }: { className?: string }) => <Skeleton className={cn("size-8 shrink-0 rounded-full", className)} />
/** A button whose label or place depends on what's loading. */
export const Btn = ({ className }: { className?: string }) => <Skeleton className={cn("h-7 w-24 shrink-0 rounded-md", className)} />

/** `n` of something, passing the row number so widths can vary: text is never all one length. */
export const times = <T,>(n: number, of: (i: number) => T) => Array.from({ length: n }, (_, i) => of(i))
export const vary = (i: number, ...widths: string[]) => widths[i % widths.length]

/** Tells a screen reader, once, that there's more to come. */
export const Loading = () => <span role="status" className="sr-only">Loading</span>
