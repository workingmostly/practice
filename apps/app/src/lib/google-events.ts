import { zonedMidnight, zonedParts } from "@/lib/format"

/** Turning events into Google's shape and back. No network or database here, so it's easily tested. */

export type GoogleEvent = {
  id: string
  status?: string
  etag?: string
  updated?: string
  summary?: string
  location?: string
  eventType?: string
  start?: { date?: string; dateTime?: string }
  end?: { date?: string; dateTime?: string }
  hangoutLink?: string
  conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] }
  attendees?: { self?: boolean; responseStatus?: string }[]
  extendedProperties?: { private?: Record<string, string> }
}

/**
 * Marks an event made in Google only to get its Meet link, while its form is still open in Practice. It has
 * the ID the event will have, so saving fills it in. Private to Practice's own access.
 */
const DRAFT = "practiceDraft"
export const DRAFT_QUERY = `${DRAFT}=1`
export const draftMark = (on: boolean) => ({ extendedProperties: { private: { [DRAFT]: on ? "1" : "0" } } })
export const isDraft = (g: GoogleEvent) => g.extendedProperties?.private?.[DRAFT] === "1"

/** The fields of a Practice event that Google gets. Notes are left out on purpose: guests could read them. */
export type PushRow = {
  id: string
  title: string
  starts_at: string
  ends_at: string
  all_day: boolean
  location: string | null
  meet_url: string | null
  google_meet: string
  updated_at: string
}

/** One entry of apply_google_events' p_events. */
export type IncomingEvent = {
  id: string
  cancelled: boolean
  updated: string | null
  etag?: string | null
  title?: string
  starts_at?: string
  ends_at?: string
  all_day?: boolean
  location?: string | null
  /** Google's own conference link. */
  meet_url?: string | null
  /** A Zoom or similar link someone put in the location. */
  video_link?: string | null
}

const VIDEO_HOSTS = ["meet.google.com", "zoom.us", "teams.microsoft.com", "teams.live.com", "whereby.com", "webex.com"]

function isVideoLink(v: string) {
  if (!/^https:\/\/\S+$/.test(v)) return false
  try {
    const host = new URL(v).hostname
    return VIDEO_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))
  } catch {
    return false
  }
}

/** The event's ID in Google, fixed by its ID here, so sending it twice can never make two. */
export const googleIdFor = (id: string) => id.replaceAll("-", "")

export function conferenceLink(g: GoogleEvent) {
  const link = g.hangoutLink ?? g.conferenceData?.entryPoints?.find((p) => p.entryPointType === "video")?.uri
  return link?.startsWith("https://") ? link : null
}

const dayOf = (iso: string, timeZone: string, plus = 0) => {
  const p = zonedParts(new Date(iso), timeZone)
  return new Date(Date.UTC(p.year, p.month - 1, p.day + plus)).toISOString().slice(0, 10)
}

export function toGoogle(row: PushRow, timeZone: string) {
  const startDay = dayOf(row.starts_at, timeZone)
  const endDay = dayOf(row.ends_at, timeZone)
  const custom = row.google_meet === "none" ? row.meet_url : null
  return {
    summary: row.title,
    status: "confirmed",
    // A Zoom or other link goes where Google's own apps look for one.
    location: row.location ?? custom ?? "",
    // The unused half is null, so an event can change between all-day and timed.
    ...(row.all_day
      ? { start: { date: startDay, dateTime: null }, end: { date: endDay > startDay ? endDay : dayOf(row.starts_at, timeZone, 1), dateTime: null } }
      : { start: { dateTime: row.starts_at, date: null, timeZone }, end: { dateTime: row.ends_at, date: null, timeZone } }),
    ...(row.google_meet === "create" && !row.meet_url
      ? { conferenceData: { createRequest: { requestId: `${googleIdFor(row.id)}-${Date.parse(row.updated_at)}`, conferenceSolutionKey: { type: "hangoutsMeet" } } } }
      : row.google_meet === "remove" ? { conferenceData: null } : {}),
  }
}

/** Google's event for the database, or null for the kinds that aren't appointments. */
export function fromGoogle(g: GoogleEvent, timeZone: string): IncomingEvent | null {
  if (g.eventType === "workingLocation" || g.eventType === "birthday" || isDraft(g)) return null
  const updated = g.updated ?? null
  const declined = g.attendees?.some((a) => a.self && a.responseStatus === "declined")
  if (g.status === "cancelled" || declined) return { id: g.id, cancelled: true, updated }

  const at = (t: GoogleEvent["start"]) => {
    if (t?.dateTime) return new Date(t.dateTime).toISOString()
    if (!t?.date) return null
    const [y, m, d] = t.date.split("-").map(Number)
    return zonedMidnight(y, m, d, timeZone).toISOString()
  }
  const starts = at(g.start)
  const ends = at(g.end)
  if (!starts || !ends || ends < starts) return null
  const location = g.location?.trim().slice(0, 1024) || null
  const conference = conferenceLink(g)
  // A video link typed into the location is a link to join, not a place.
  const linkInLocation = !conference && location && isVideoLink(location) ? location : null
  return {
    id: g.id,
    cancelled: false,
    updated,
    etag: g.etag ?? null,
    title: g.summary?.trim().slice(0, 1024) || "(No title)",
    starts_at: starts,
    ends_at: ends,
    all_day: Boolean(g.start?.date),
    location: linkInLocation ? null : location,
    meet_url: conference,
    video_link: linkInLocation,
  }
}
