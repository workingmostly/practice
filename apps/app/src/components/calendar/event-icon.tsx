import { CalendarDays, Dumbbell, MessagesSquare, type LucideIcon } from "lucide-react"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { cn } from "@/lib/utils"

/** What each kind of event is. Kept neutral, with no ticks: green or a tick reads as done. */
const ICONS: Record<string, LucideIcon> = { session: Dumbbell, check_in: MessagesSquare, other: CalendarDays }

/** An event's icon, with the client's picture on its corner when it's with one. */
export function EventIcon({ kind, client, className }: {
  kind: string
  client?: { name: string; avatar_url: string | null } | null
  className?: string
}) {
  const Icon = ICONS[kind] ?? CalendarDays
  return (
    <span aria-hidden className={cn("relative grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-foreground/70", className)}>
      <Icon className="size-[50%]" />
      {client ? <ClientAvatar name={client.name} src={client.avatar_url} className="absolute -right-1.5 -bottom-1.5 size-5 text-[8px] ring-2 ring-background" /> : null}
    </span>
  )
}
