import { LIGHT_ICONS } from "@/lib/clients"
import { initials, tint } from "@/lib/format"
import { cn } from "@/lib/utils"

export function ClientAvatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  return (
    <span
      className={cn("grid size-8 shrink-0 place-items-center overflow-hidden rounded-full text-xs font-semibold", src ? "text-foreground/80" : "text-[#1f1e1c]/80", className)}
      style={{ background: src ? undefined : tint(name) }}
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
