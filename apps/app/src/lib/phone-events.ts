import "server-only"
import { addMeetLink, createEvent, updateEvent } from "@/app/(app)/calendar/actions"
import { getEvent, type CalEvent } from "@/lib/data/calendar"
import { eventWhen } from "@/lib/format"
import { check, newId, toForm } from "@/lib/phone"
import { currentPrograms } from "@/lib/phone-plans"

/** Events as the app gets them: when each is, already in words, and the plan to train someone from on a session. */
export async function toPhoneEvents(events: CalEvent[], timezone: string) {
  const session = (e: CalEvent) => (e.kind === "session" ? e.client?.id : undefined)
  const programs = await currentPrograms([...new Set(events.flatMap((e) => session(e) ?? []))])
  return events.map((e) => ({ ...e, ...eventWhen(e, timezone), program: programs.get(session(e) ?? "") ?? null }))
}

const text = (v: unknown) => (typeof v === "string" ? v : "")

/**
 * Saves an event from the app, new or changed. The app makes up a new one's id, and may send it again if the signal
 * dropped before it heard back. `meet` asks for a Google Meet link, added once it's saved. Returns anything the coach
 * should know.
 */
export async function savePhoneEvent(b: Record<string, unknown>, existing?: string): Promise<{ warning: string | null }> {
  const at = { title: text(b.title), date: text(b.date), start: text(b.start), minutes: Number(b.minutes) || 60 }
  const id = existing ?? newId(b.id)
  const form = toForm({ ...at, kind: b.kind, client_id: b.clientId, all_day: b.allDay === true, location: b.location, meet_url: b.meetUrl, notes: b.notes, new_id: existing ? null : id })
  const saved = check(existing ? await updateEvent(existing, null, form) : id && (await getEvent(id)) ? {} : await createEvent(null, form))
  const meet = id && b.meet === true && !b.meetUrl && b.allDay !== true ? await addMeetLink({ eventId: id, ...at }) : null
  return { warning: meet?.error ?? ("warning" in saved ? saved.warning : null) ?? null }
}
