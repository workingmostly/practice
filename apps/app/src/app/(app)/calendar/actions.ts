"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getScope } from "@/lib/dal"
import { zonedMidnight, zonedParts } from "@/lib/format"
import { discardMeetDraft, makeMeetDraft, pushEvent, type PushResult } from "@/lib/google-calendar"
import { refreshPhones } from "@/lib/notify"

export type EventState = { error?: string; ok?: boolean; warning?: string } | null

const EventInput = z.object({
  title: z.string().trim().max(1024),
  kind: z.enum(["session", "check_in", "consult", "other"]),
  client_id: z.uuid().nullable(),
  date: z.iso.date({ error: "Pick a date." }),
  start: z.string().regex(/^\d{2}:\d{2}$/, "Pick a start time."),
  minutes: z.coerce.number().int().min(5).max(366 * 24 * 60),
  location: z.string().max(1024).nullable(),
  meet_url: z.url({ protocol: /^https$/, error: "The video link should start with https://" }).nullable(),
  notes: z.string().max(5000).nullable(),
  meet_draft: z.uuid().nullable(),
  /** The iPhone app's own id for a new event, so sending it twice can't add it twice. */
  new_id: z.uuid().nullable(),
})

const blank = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null)

function eventTimes(d: { date: string; start: string; minutes: number }, tz: string, allDay: boolean) {
  const [y, m, day] = d.date.split("-").map(Number)
  const [h, min] = d.start.split(":").map(Number)
  // All-day events run from midnight to midnight, however long those days are.
  let starts = new Date(zonedMidnight(y, m, day, tz).getTime() + (allDay ? 0 : h * 60 + min) * 60_000)
  if (!allDay) {
    // On the day the clocks change, midnight plus nine hours isn't 09:00.
    const p = zonedParts(starts, tz)
    if (p.day === day) starts = new Date(starts.getTime() + (h * 60 + min - p.hour * 60 - p.minute) * 60_000)
  }
  const ends = allDay
    ? zonedMidnight(y, m, day + Math.max(1, Math.round(d.minutes / 1440)), tz)
    : new Date(starts.getTime() + d.minutes * 60_000)
  return { starts, ends, allDay }
}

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
    meet_draft: blank(form.get("meet_draft")),
    new_id: blank(form.get("new_id")),
  })
  if (!parsed.success) return { error: parsed.error.issues[0].message } as const
  const scope = await getScope()
  const d = parsed.data
  const { starts, ends, allDay } = eventTimes(d, scope.workspace.timezone, form.get("all_day") === "1")

  let title = d.title
  if (!title && d.client_id) {
    const { data } = await scope.supabase.from("clients").select("name").eq("id", d.client_id).single()
    title = `${d.kind === "check_in" ? "Check-in" : d.kind === "consult" ? "Consult" : "Session"}: ${data?.name ?? "client"}`
  }
  if (!title) return { error: "Give the event a title or pick a client." } as const
  return {
    scope,
    // A new event whose Meet link is already made: it has to be saved under the ID Google has it by.
    meetDraft: d.meet_url ? d.meet_draft : null,
    newId: d.new_id,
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
    ...r.row, workspace_id: r.scope.wsId, google_dirty: true,
    ...(r.meetDraft ? { id: r.meetDraft, google_meet: "linked" } : { google_meet: "none", ...(r.newId ? { id: r.newId } : {}) }),
  }).select("id").single()
  if (error || !data) return { error: "Couldn't save the event. Please try again." }
  await syncCheckIn(r.scope, data.id, r.row)
  const pushed = await pushEvent(r.scope.wsId, data.id)
  refreshPhones(r.scope.wsId)
  revalidatePath("/", "layout")
  return { ok: true, warning: PUSH_WARNING[pushed] }
}

export async function updateEvent(id: string, _: EventState, form: FormData): Promise<EventState> {
  const r = await readEvent(form)
  if ("error" in r) return { error: r.error }
  const { data: old } = await r.scope.supabase.from("events").select("meet_url, google_meet").eq("id", id).eq("workspace_id", r.scope.wsId).maybeSingle()
  if (!old) return { error: "That event isn't there any more." }
  const google_meet = old.meet_url === r.row.meet_url ? old.google_meet : old.google_meet === "linked" || old.google_meet === "remove" ? "remove" : "none"
  const { error } = await r.scope.supabase.from("events").update({ ...r.row, google_dirty: true, google_meet }).eq("id", id).eq("workspace_id", r.scope.wsId)
  if (error) return { error: "Couldn't save the event. Please try again." }
  await syncCheckIn(r.scope, id, r.row)
  const pushed = await pushEvent(r.scope.wsId, id)
  refreshPhones(r.scope.wsId)
  revalidatePath("/", "layout")
  return { ok: true, warning: PUSH_WARNING[pushed] }
}

export async function cancelEvent(id: string): Promise<{ error?: string }> {
  const { supabase, wsId } = await getScope()
  const { data, error } = await supabase.from("events").update({ status: "cancelled", google_dirty: true }).eq("id", id).eq("workspace_id", wsId).select("id")
  if (error || !data?.length) return { error: "Couldn't cancel the event. Please try again." }
  const pushed = await pushEvent(wsId, id)
  refreshPhones(wsId)
  if (pushed !== "rejected") await supabase.from("check_ins").update({ status: "missed" }).eq("event_id", id).eq("status", "upcoming")
  revalidatePath("/", "layout")
  return pushed === "rejected" ? { error: PUSH_WARNING.rejected } : {}
}

export type MeetResult = { link?: string; draftId?: string; pending?: boolean; error?: string }

const MEET_ERROR = {
  off: "Practice can't reach your Google Calendar. Connect it in Settings, or paste a link instead.",
  no_meet: "Your Google account can't create Meet links. Paste another link instead.",
  failed: "Google couldn't make a Meet link just now. Try again, or paste a link instead.",
}

const DraftTime = EventInput.pick({ date: true, start: true, minutes: true })

/** Makes a Google Meet link there and then. An event that's already saved gets it straight away; a new one when it's saved. */
export async function addMeetLink(input: { eventId?: string; title: string; date: string; start: string; minutes: number }): Promise<MeetResult> {
  const { supabase, wsId, workspace } = await getScope()
  if (!input.eventId) {
    const d = DraftTime.safeParse(input)
    if (!d.success) return { error: d.error.issues[0].message }
    const { starts, ends } = eventTimes(d.data, workspace.timezone, false)
    const made = await makeMeetDraft(wsId, { title: input.title.trim().slice(0, 1024) || "New event", starts_at: starts.toISOString(), ends_at: ends.toISOString() })
    return "error" in made ? { error: MEET_ERROR[made.error] } : { link: made.link, draftId: made.id }
  }

  const mine = () => supabase.from("events").select("meet_url, google_meet").eq("id", input.eventId!).eq("workspace_id", wsId).maybeSingle()
  const put = (row: { meet_url: string | null; google_meet: string; google_dirty?: boolean }) => supabase.from("events").update(row).eq("id", input.eventId!).eq("workspace_id", wsId)
  const { data: old } = await mine()
  if (!old) return { error: "That event isn't there any more." }
  if (old.google_meet === "linked" && old.meet_url) return { link: old.meet_url }
  const { error } = await put({ meet_url: null, google_meet: "create", google_dirty: true })
  if (error) return { error: MEET_ERROR.failed }
  const pushed = await pushEvent(wsId, input.eventId)
  if (pushed !== "ok") {
    // Back to how it was: the coach has been told it didn't work, so it mustn't turn up later.
    await put({ meet_url: old.meet_url, google_meet: old.google_meet })
    return { error: pushed === "rejected" ? PUSH_WARNING.rejected : MEET_ERROR[pushed === "later" ? "failed" : pushed] }
  }
  const { data: now } = await mine()
  revalidatePath("/", "layout")
  return now?.meet_url ? { link: now.meet_url } : { pending: true }
}

/** The form was closed, or its new link taken off, before the event was saved. */
export async function dropMeetDraft(draftId: string) {
  const { wsId } = await getScope()
  if (z.uuid().safeParse(draftId).success) await discardMeetDraft(wsId, draftId)
}
