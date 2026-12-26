import "server-only"
import { after } from "next/server"
import { getScope } from "@/lib/dal"
import { isStale, syncGoogle } from "@/lib/google-calendar"
import { zonedMidnight, zonedParts } from "@/lib/format"
import type { Tables } from "@/lib/supabase/types"

export type CalView = "month" | "week" | "day"

export type CalEvent = {
  id: string
  title: string
  kind: string
  startsAt: string
  endsAt: string
  allDay: boolean
  location: string | null
  meetUrl: string | null
  /** The link is a Google Meet that belongs to the event. */
  googleMeet: boolean
  notes: string | null
  source: string
  client: { id: string; name: string } | null
  checkInId: string | null
}

/** The range a view covers around a date (YYYY-MM-DD), in the coach's timezone. Weeks start on Monday. */
export function viewRange(view: CalView, date: string, timeZone: string) {
  const [y, m, d] = date.split("-").map(Number)
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  const monday = d - ((weekday + 6) % 7)
  if (view === "day") return { from: zonedMidnight(y, m, d, timeZone), to: zonedMidnight(y, m, d + 1, timeZone) }
  if (view === "week") return { from: zonedMidnight(y, m, monday, timeZone), to: zonedMidnight(y, m, monday + 7, timeZone) }
  // Month: the Monday on or before the 1st, for six weeks.
  const firstWeekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay()
  const start = 1 - ((firstWeekday + 6) % 7)
  return { from: zonedMidnight(y, m, start, timeZone), to: zonedMidnight(y, m, start + 42, timeZone) }
}

const EVENT = "id, title, kind, starts_at, ends_at, all_day, location, meet_url, google_meet, notes, source, clients(id, name), check_ins(id)" as const

type EventRow = Pick<Tables<"events">, "id" | "title" | "kind" | "starts_at" | "ends_at" | "all_day" | "location" | "meet_url" | "google_meet" | "notes" | "source"> & { clients: unknown; check_ins: unknown }

function toEvent(e: EventRow): CalEvent {
  const ci = Array.isArray(e.check_ins) ? e.check_ins[0] : e.check_ins
  return {
    id: e.id,
    title: e.title,
    kind: e.kind,
    startsAt: e.starts_at,
    endsAt: e.ends_at,
    allDay: e.all_day,
    location: e.location,
    meetUrl: e.meet_url,
    googleMeet: e.google_meet === "linked",
    notes: e.notes,
    source: e.source,
    client: e.clients as { id: string; name: string } | null,
    checkInId: (ci as { id: string } | null | undefined)?.id ?? null,
  }
}

/** One event, or null when it's gone or was cancelled. */
export async function getEvent(id: string): Promise<CalEvent | null> {
  const { supabase, wsId } = await getScope()
  const { data } = await supabase.from("events").select(EVENT).eq("workspace_id", wsId).eq("id", id).neq("status", "cancelled").maybeSingle()
  return data ? toEvent(data) : null
}

export async function getCalendar(view: CalView, date: string) {
  const { supabase, wsId, workspace } = await getScope()
  const { from, to } = viewRange(view, date, workspace.timezone)
  const [{ data: events }, { data: clients }, { data: google }] = await Promise.all([
    supabase.from("events")
      .select(EVENT)
      .eq("workspace_id", wsId).neq("status", "cancelled")
      .lt("starts_at", to.toISOString()).gt("ends_at", from.toISOString())
      .order("starts_at").limit(1000),
    supabase.from("clients").select("id, name").eq("workspace_id", wsId).in("status", ["active", "paused", "lead"]).order("name"),
    supabase.from("integrations").select("status, sync_state").eq("workspace_id", wsId).eq("provider", "google").maybeSingle(),
  ])
  // Usually up to date already, from Google's own calls: this catches any that were missed.
  if (google?.status === "connected" && isStale(google.sync_state)) {
    after(() => syncGoogle(wsId).catch((e) => console.error("Google sync failed", e)))
  }
  const today = zonedParts(new Date(), workspace.timezone)
  return {
    timezone: workspace.timezone,
    today: `${today.year}-${String(today.month).padStart(2, "0")}-${String(today.day).padStart(2, "0")}`,
    googleConnected: google?.status === "connected",
    clients: clients ?? [],
    events: (events ?? []).map(toEvent),
  }
}
