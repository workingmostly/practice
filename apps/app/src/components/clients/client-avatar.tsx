import { LIGHT_ICONS } from "@/lib/clients"
import { TINTED, initials, tint } from "@/lib/format"
import { cn } from "@/lib/utils"

/** The neutral ground for a coach's or practice's initials: the colours belong to clients. */
export const NEUTRAL = "bg-[#e3dfd8] text-[#1f1e1c]/80 dark:bg-[#3a3733] dark:text-[#ece9e3]"

/** Someone's photo, or their initials: in their own colour for a client, neutral for a `coach`. */
export function ClientAvatar({ name, src, coach = false, className }: { name: string; src?: string | null; coach?: boolean; className?: string }) {
  return (
    <span
      className={cn("grid size-8 shrink-0 place-items-center overflow-hidden rounded-full text-xs font-semibold", !src && (coach ? NEUTRAL : TINTED), className)}
      style={src || coach ? undefined : tint(name)}
    >
      {src ? <img src={src} alt="" className="size-full object-cover" /> : initials(name)}
    </span>
  )
}

export function AppIcon({ src, label, className }: { src: string | null; label: string; className?: string }) {
  return src ? (
    <img src={src} alt={label} title={label} className={cn("size-5 rounded-[5px]", LIGHT_ICONS.has(src) && "border border-black/10", className)} />
  ) : (
    <span title={label} className={cn("grid size-5 place-items-center rounded-[5px] bg-muted text-[10px] font-semibold text-muted-foreground", className)}>
      {label.slice(0, 2)}
    </span>
  )
}
