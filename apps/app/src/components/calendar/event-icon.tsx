import { ClientAvatar } from "@/components/clients/client-avatar"
import { cn } from "@/lib/utils"
import type { EventLook } from "./event-kinds"

/** An event's icon in its kind's colour, with the client's picture on its corner when it's with one. */
export function EventIcon({ look, client, className }: {
  look: EventLook
  client?: { name: string; avatar_url: string | null } | null
  className?: string
}) {
  const Icon = look.icon
  return (
    <span aria-hidden className={cn("relative grid size-9 shrink-0 place-items-center rounded-lg", look.tone, className)}>
      <Icon className="size-[50%]" />
      {client ? <ClientAvatar name={client.name} src={client.avatar_url} className="absolute -right-1.5 -bottom-1.5 size-5 text-[8px] ring-2 ring-background" /> : null}
    </span>
  )
}
