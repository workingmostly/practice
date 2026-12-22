import { CalendarDays, Dumbbell, Handshake, MessagesSquare, type LucideIcon } from "lucide-react"

/**
 * What each kind of event looks like, everywhere it shows: the calendar and its legend, the details card and
 * the homepage. No green, and no ticks: both read as done, and these are mostly still to come.
 */
export type EventLook = {
  label: string
  icon: LucideIcon
  /** The solid colour: the legend's key, and the edge of an event on the calendar. */
  key: string
  /** The pale fill with text that reads on it, for icons and labels. */
  tone: string
  /** An event on the calendar: the pale fill, a fine border and the solid edge. */
  event: string
}

export const EVENT_KINDS: Record<"session" | "check_in" | "consult" | "other", EventLook> = {
  session: {
    label: "Session", icon: Dumbbell, key: "bg-[#5B8BD0]", tone: "bg-[#E6EEF9] text-[#1F3A5F]",
    event: "bg-[#E6EEF9] text-[#1F3A5F] border-[#C9D8EE] border-l-3 border-l-[#5B8BD0]",
  },
  check_in: {
    label: "Check-in", icon: MessagesSquare, key: "bg-[#A26BC4]", tone: "bg-[#F3E9F9] text-[#542C6E]",
    event: "bg-[#F3E9F9] text-[#542C6E] border-[#E0CBED] border-l-3 border-l-[#A26BC4]",
  },
  consult: {
    label: "Consult", icon: Handshake, key: "bg-[#D8708F]", tone: "bg-[#FBE9EE] text-[#74283F]",
    event: "bg-[#FBE9EE] text-[#74283F] border-[#F0CDD7] border-l-3 border-l-[#D8708F]",
  },
  other: {
    label: "Other", icon: CalendarDays, key: "bg-[#D9A441]", tone: "bg-[#F8EFDC] text-[#5C4419]",
    event: "bg-[#F8EFDC] text-[#5C4419] border-[#EADCBD] border-l-3 border-l-[#D9A441]",
  },
}

/** What's only in the coach's Google Calendar. */
export const GOOGLE_EVENT: EventLook = {
  label: "Event", icon: CalendarDays, key: "bg-[#A8A39A]", tone: "bg-muted text-foreground/70",
  event: "bg-muted text-foreground border-hairline border-l-3 border-l-[#A8A39A]",
}

/** An event from Google counts as Practice's once it's a session, a check-in, a consult or a client's. */
export function eventLook(e: { kind: string; source: string; client: unknown }): EventLook {
  if (e.source === "google" && e.kind === "other" && !e.client) return GOOGLE_EVENT
  return EVENT_KINDS[e.kind as keyof typeof EVENT_KINDS] ?? EVENT_KINDS.other
}
