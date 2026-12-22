"use client"

import Link from "next/link"
import { AlignLeft, ClipboardCheck, Clock, Copy, MapPin, Pencil, Video, X } from "lucide-react"
import { Popover as PopoverPrimitive } from "radix-ui"
import { toast } from "sonner"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent } from "@/components/ui/popover"
import type { CalEvent } from "@/lib/data/calendar"
import { eventWhen } from "@/lib/format"

const KIND: Record<string, { label: string; dot: string }> = {
  session: { label: "Session", dot: "bg-[#6C97D3]" },
  check_in: { label: "Check-in", dot: "bg-[#62AD82]" },
  other: { label: "Event", dot: "bg-muted-foreground/50" },
}

/** The card's width, and a little air, which it needs on one side of the event to open there. */
const ROOM = 360

/** An event at a glance, next to where it was clicked. Changing it is a step on, in the edit form. */
export function EventDetails({ event, anchor, timezone, onEdit, onClose }: {
  event: CalEvent
  anchor: HTMLElement
  timezone: string
  onEdit: () => void
  onClose: () => void
}) {
  const kind = KIND[event.kind] ?? KIND.other
  const { day, time } = eventWhen(event, timezone)
  const box = anchor.getBoundingClientRect()
  const beside = box.left >= ROOM || window.innerWidth - box.right >= ROOM
  const location = event.location?.trim()
  const notes = event.notes?.trim()
  return (
    <Popover open onOpenChange={(o) => !o && onClose()}>
      <PopoverPrimitive.Anchor virtualRef={{ current: anchor }} />
      <PopoverContent
        side={beside ? "right" : "bottom"}
        align={beside ? "start" : "center"}
        sideOffset={8}
        collisionPadding={12}
        aria-labelledby="event-details-title"
        className="max-h-(--radix-popover-content-available-height) w-84 max-w-[calc(100vw-24px)] gap-0 overflow-y-auto rounded-xl p-0 shadow-lg"
        onCloseAutoFocus={(e) => {
          // Back to the event, unless the person has already moved on to something else.
          e.preventDefault()
          if (!document.activeElement || document.activeElement === document.body) anchor.focus({ preventScroll: true })
        }}
      >
        <div className="flex items-center gap-2 pt-2.5 pr-2.5 pl-4 text-xs text-muted-foreground">
          <span aria-hidden className={`size-2 rounded-full ${kind.dot}`} />
          <span className="flex-1">{kind.label}{event.source === "google" ? " · From Google Calendar" : ""}</span>
          <Button size="icon-sm" variant="ghost" aria-label="Close" onClick={onClose}><X /></Button>
        </div>
        <h2 id="event-details-title" className="px-4 pt-0.5 text-base leading-snug font-semibold text-balance wrap-anywhere">{event.title}</h2>

        <div className="grid gap-3 px-4 pt-3 pb-4">
          <Row icon={Clock}>
            <div>{day}</div>
            <div className="text-muted-foreground tabular-nums">{time}</div>
          </Row>
          {location ? (
            <Row icon={MapPin}>
              {/^https?:\/\//.test(location)
                ? <a href={location} target="_blank" rel="noreferrer" className="underline underline-offset-2">{location}</a>
                : location}
            </Row>
          ) : null}
          {notes ? <Row icon={AlignLeft}><p className="max-h-40 overflow-y-auto whitespace-pre-wrap">{notes}</p></Row> : null}
          {event.client ? (
            <Link href={`/clients/${event.client.id}`} className="-mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-muted">
              <ClientAvatar name={event.client.name} className="size-7" />
              <span className="min-w-0 flex-1 truncate font-medium">{event.client.name}</span>
              <span className="text-xs text-muted-foreground">View client</span>
            </Link>
          ) : null}
          {event.checkInId ? (
            <Link href={`/check-ins/${event.checkInId}`} className="-mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-muted">
              <span className="grid size-7 place-items-center"><ClipboardCheck className="size-4 text-muted-foreground" /></span>
              <span className="font-medium">Check-in notes</span>
            </Link>
          ) : null}
        </div>

        <div className="sticky bottom-0 flex items-center gap-2 border-t border-hairline bg-popover px-4 py-3">
          {event.meetUrl ? (
            <>
              <Button asChild>
                <a href={event.meetUrl} target="_blank" rel="noreferrer"><Video /> {event.meetUrl.startsWith("https://meet.google.com/") ? "Join Google Meet" : "Join call"}</a>
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Copy call link"
                title="Copy call link"
                onClick={() => navigator.clipboard.writeText(event.meetUrl!).then(() => toast.success("Link copied"), () => toast.error("Couldn't copy the link."))}
              >
                <Copy />
              </Button>
            </>
          ) : null}
          <Button variant="outline" className="ml-auto" onClick={onEdit}><Pencil /> Edit</Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function Row({ icon: Icon, children }: { icon: typeof Clock; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1 wrap-anywhere">{children}</div>
    </div>
  )
}
