"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getScope } from "@/lib/dal"
import { zonedMidnight, zonedParts } from "@/lib/format"
import { pushEvent, type PushResult } from "@/lib/google-calendar"

export type EventState = { error?: string; ok?: boolean; warning?: string } | null

const EventInput = z.object({
  title: z.string().trim().max(1024),
  kind: z.enum(["session", "check_in", "other"]),
  client_id: z.uuid().nullable(),
  date: z.iso.date({ error: "Pick a date." }),
  start: z.string().regex(/^\d{2}:\d{2}$/, "Pick a start time."),
  minutes: z.coerce.number().int().min(5).max(366 * 24 * 60),
  location: z.string().max(1024).nullable(),
  meet_url: z.url({ protocol: /^https$/, error: "The video link should start with https://" }).nullable(),
  notes: z.string().max(5000).nullable(),
})

const blank = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null)

async function readEvent(form: FormData) {
  const parsed = EventInput.safeParse({
    title: blank(form.get("title")) ?? "",
    kind: blank(form.get("kind")) ?? "session",
    client_id: blank(form.get("client_id")),
    date: blank(form.get("date")) ?? "",
    start: blank(form.get("start")) ?? "",
    minutes: blank(form.get("minutes")) ?? "60",
    location: blank(form.get("location")),
    meet_url: blank(form.get("meet_url")),
    notes: blank(form.get("notes")),
  })
  if (!parsed.success) return { error: parsed.error.issues[0].message } as const
  const scope = await getScope()
  const d = parsed.data
  const [y, m, day] = d.date.split("-").map(Number)
  const [h, min] = d.start.split(":").map(Number)
  const tz = scope.workspace.timezone
  // All-day events run from midnight to midnight, however long those days are.
  const allDay = form.get("all_day") === "1"
  let starts = new Date(zonedMidnight(y, m, day, tz).getTime() + (allDay ? 0 : h * 60 + min) * 60_000)
  if (!allDay) {
    // On the day the clocks change, midnight plus nine hours isn't 09:00.
    const p = zonedParts(starts, tz)
    if (p.day === day) starts = new Date(starts.getTime() + (h * 60 + min - p.hour * 60 - p.minute) * 60_000)
  }
  const ends = allDay
    ? zonedMidnight(y, m, day + Math.max(1, Math.round(d.minutes / 1440)), tz)
    : new Date(starts.getTime() + d.minutes * 60_000)

  let title = d.title
  if (!title && d.client_id) {
    const { data } = await scope.supabase.from("clients").select("name").eq("id", d.client_id).single()
    title = `${d.kind === "check_in" ? "Check-in" : "Session"}: ${data?.name ?? "client"}`
  }
  if (!title) return { error: "Give the event a title or pick a client." } as const
  return {
    scope,
    // Asked for, and only used if there's no link already.
    addMeet: form.get("add_meet") === "on" && !d.meet_url,
    row: {
      title,
      kind: d.kind,
      client_id: d.client_id,
      starts_at: starts.toISOString(),
      ends_at: ends.toISOString(),
      all_day: allDay,
      location: d.location,
      meet_url: d.meet_url,
      notes: d.notes,
    },
  } as const
}

/** What to tell the coach when Google didn't take a change as it was. Waiting is fine: it's sent later. */
const PUSH_WARNING: Partial<Record<PushResult, string>> = {
  rejected: "Google Calendar wouldn't accept that change, probably because someone else organises the event.",
  no_meet: "Saved, but your Google account can't create Meet links. Add a video link yourself.",
}

/** Check-ins on the calendar get a matching check-in record for notes and transcripts. */
async function syncCheckIn(scope: Awaited<ReturnType<typeof getScope>>, eventId: string, row: { kind: string; client_id: string | null; starts_at: string }) {
  const { supabase, wsId } = scope
  if (row.kind === "check_in" && row.client_id) {
    const { data: existing } = await supabase.from("check_ins").select("id").eq("event_id", eventId).maybeSingle()
    if (existing) await supabase.from("check_ins").update({ client_id: row.client_id, scheduled_at: row.starts_at }).eq("id", existing.id)
    else await supabase.from("check_ins").insert({ workspace_id: wsId, client_id: row.client_id, event_id: eventId, scheduled_at: row.starts_at })
  } else {
    // No longer a check-in: drop the record only if nothing was written in it.
    await supabase.from("check_ins").delete().eq("event_id", eventId).is("notes", null).is("transcript", null)
  }
}

export async function createEvent(_: EventState, form: FormData): Promise<EventState> {
  const r = await readEvent(form)
  if ("error" in r) return { error: r.error }
  const { data, error } = await r.scope.supabase.from("events").insert({
    ...r.row, workspace_id: r.scope.wsId, google_dirty: true, google_meet: r.addMeet ? "create" : "none",
  }).select("id").single()
  if (error || !data) return { error: "Couldn't save the event. Please try again." }
  await syncCheckIn(r.scope, data.id, r.row)
  const pushed = await pushEvent(r.scope.wsId, data.id)
  revalidatePath("/", "layout")
  return { ok: true, warning: PUSH_WARNING[pushed] }
}

export async function updateEvent(id: string, _: EventState, form: FormData): Promise<EventState> {
  const r = await readEvent(form)
  if ("error" in r) return { error: r.error }
  const { data: old } = await r.scope.supabase.from("events").select("meet_url, google_meet").eq("id", id).eq("workspace_id", r.scope.wsId).maybeSingle()
  if (!old) return { error: "That event isn't there any more." }
  const google_meet = r.addMeet ? "create" : old.meet_url === r.row.meet_url && old.google_meet !== "create" ? old.google_meet : old.google_meet === "linked" || old.google_meet === "remove" ? "remove" : "none"
  const { error } = await r.scope.supabase.from("events").update({ ...r.row, google_dirty: true, google_meet }).eq("id", id).eq("workspace_id", r.scope.wsId)
  if (error) return { error: "Couldn't save the event. Please try again." }
  await syncCheckIn(r.scope, id, r.row)
  const pushed = await pushEvent(r.scope.wsId, id)
  revalidatePath("/", "layout")
  return { ok: true, warning: PUSH_WARNING[pushed] }
}

export async function cancelEvent(id: string): Promise<{ error?: string }> {
  const { supabase, wsId } = await getScope()
  const { data, error } = await supabase.from("events").update({ status: "cancelled", google_dirty: true }).eq("id", id).eq("workspace_id", wsId).select("id")
  if (error || !data?.length) return { error: "Couldn't cancel the event. Please try again." }
  const pushed = await pushEvent(wsId, id)
  if (pushed !== "rejected") await supabase.from("check_ins").update({ status: "missed" }).eq("event_id", id).eq("status", "upcoming")
  revalidatePath("/", "layout")
  return pushed === "rejected" ? { error: PUSH_WARNING.rejected } : {}
}
