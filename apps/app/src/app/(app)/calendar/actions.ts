"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getScope } from "@/lib/dal"
import { zonedMidnight } from "@/lib/format"

export type EventState = { error?: string; ok?: boolean } | null

const EventInput = z.object({
  title: z.string().trim().max(200),
  kind: z.enum(["session", "check_in", "other"]),
  client_id: z.uuid().nullable(),
  date: z.iso.date({ error: "Pick a date." }),
  start: z.string().regex(/^\d{2}:\d{2}$/, "Pick a start time."),
  minutes: z.coerce.number().int().min(5).max(24 * 60),
  location: z.string().max(200).nullable(),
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
  const starts = new Date(zonedMidnight(y, m, day, scope.workspace.timezone).getTime() + (h * 60 + min) * 60_000)
  const ends = new Date(starts.getTime() + d.minutes * 60_000)

  let title = d.title
  if (!title && d.client_id) {
    const { data } = await scope.supabase.from("clients").select("name").eq("id", d.client_id).single()
    title = `${d.kind === "check_in" ? "Check-in" : "Session"}: ${data?.name ?? "client"}`
  }
  if (!title) return { error: "Give the event a title or pick a client." } as const
  return {
    scope,
    row: {
      title,
      kind: d.kind,
      client_id: d.client_id,
      starts_at: starts.toISOString(),
      ends_at: ends.toISOString(),
      location: d.location,
      meet_url: d.meet_url,
      notes: d.notes,
    },
  } as const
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
  const { data, error } = await r.scope.supabase.from("events").insert({ ...r.row, workspace_id: r.scope.wsId }).select("id").single()
  if (error || !data) return { error: "Couldn't save the event. Please try again." }
  await syncCheckIn(r.scope, data.id, r.row)
  revalidatePath("/", "layout")
  return { ok: true }
}

export async function updateEvent(id: string, _: EventState, form: FormData): Promise<EventState> {
  const r = await readEvent(form)
  if ("error" in r) return { error: r.error }
  const { error } = await r.scope.supabase.from("events").update(r.row).eq("id", id).eq("workspace_id", r.scope.wsId)
  if (error) return { error: "Couldn't save the event. Please try again." }
  await syncCheckIn(r.scope, id, r.row)
  revalidatePath("/", "layout")
  return { ok: true }
}

export async function cancelEvent(id: string) {
  const { supabase, wsId } = await getScope()
  await supabase.from("events").update({ status: "cancelled" }).eq("id", id).eq("workspace_id", wsId)
  await supabase.from("check_ins").update({ status: "missed" }).eq("event_id", id).eq("status", "upcoming")
  revalidatePath("/", "layout")
}
