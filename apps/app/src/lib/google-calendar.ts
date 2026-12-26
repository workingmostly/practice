import "server-only"
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto"
import { env } from "@/lib/env"
import { CALENDAR_SCOPE, emailFromIdToken, exchangeGoogleCode, GoogleAccessEnded, googleConfigured, refreshGoogleToken, revokeGoogle } from "@/lib/google"
import { conferenceLink, DRAFT_QUERY, draftMark, fromGoogle, googleIdFor, isDraft, toGoogle, type GoogleEvent, type IncomingEvent } from "@/lib/google-events"
import { refreshPhones } from "@/lib/notify"
import { createServiceClient } from "@/lib/supabase/server"

/**
 * Two-way sync with the coach's main Google Calendar.
 *
 * Out: a change in Practice marks its event google_dirty and is sent straight away (pushEvent). If Google
 * can't be reached it stays marked, and the next sync sends it.
 * In: Google calls /api/webhooks/google when something changes, and pull() asks what, using a sync token.
 * The daily cron and opening the calendar sync too, so a missed call only means a delay.
 *
 * Everything here uses the secret key: callers must have checked the workspace first.
 */

const API = "https://www.googleapis.com/calendar/v3"
const CALENDAR = `${API}/calendars/primary/events`
const DAY = 86_400_000
/** How much of Google Calendar is brought in, and how old that window gets before it's moved along. */
const WINDOW = { back: 30 * DAY, ahead: 180 * DAY, renew: 14 * DAY }

type Admin = ReturnType<typeof createServiceClient>
type Secret = { refresh_token: string; access_token?: string; expires_at?: number }
type Channel = { id: string; resourceId: string; expiresAt: number }
type SyncState = { syncToken?: string | null; from?: string; to?: string; fullAt?: number; syncedAt?: number; channel?: Channel | null }
type Connection = { admin: Admin; wsId: string; account: string; token: string; timeZone: string; state: SyncState }

class GoogleError extends Error {
  constructor(readonly status: number, readonly reason: string) {
    super(`Google Calendar said ${status} ${reason}`)
  }
  /** Worth sending again later, unlike a request Google will never accept. */
  get temporary() {
    return this.status === 401 || this.status === 429 || this.status >= 500 || (this.status === 403 && /limit|quota/i.test(this.reason))
  }
}

async function google<T>(token: string, method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => null)
    throw new GoogleError(res.status, err?.error?.errors?.[0]?.reason ?? "")
  }
  const text = await res.text()
  return (text ? JSON.parse(text) : null) as T
}

/** Database errors are thrown, so a sync never records progress it didn't make. */
function must<T extends { error: { message: string } | null }>(r: T): T {
  if (r.error) throw new Error(r.error.message)
  return r
}

async function readSecret(admin: Admin, wsId: string): Promise<Secret | null> {
  const { data } = must(await admin.rpc("read_integration_secret", { p_workspace: wsId, p_provider: "google" }))
  try {
    const s = JSON.parse(data ?? "null") as Secret | null
    return s?.refresh_token ? s : null
  } catch {
    return null
  }
}

/** The connection with a working access token, or null when Google isn't connected. */
async function connect(wsId: string): Promise<Connection | null> {
  if (!googleConfigured()) return null
  const admin = createServiceClient()
  const { data: row } = must(await admin.from("integrations").select("account_label, sync_state, workspaces(timezone)")
    .eq("workspace_id", wsId).eq("provider", "google").eq("status", "connected").maybeSingle())
  if (!row) return null
  const secret = await readSecret(admin, wsId)
  if (!secret) return null

  let token = secret.access_token
  if (!token || (secret.expires_at ?? 0) < Date.now() + 60_000) {
    try {
      const t = await refreshGoogleToken(secret.refresh_token)
      token = t.access_token
      const next: Secret = { refresh_token: t.refresh_token ?? secret.refresh_token, access_token: token, expires_at: Date.now() + t.expires_in * 1000 }
      must(await admin.rpc("refresh_integration_secret", { p_workspace: wsId, p_provider: "google", p_secret: JSON.stringify(next) }))
    } catch (e) {
      if (!(e instanceof GoogleAccessEnded)) throw e
      await admin.from("integrations").update({ status: "error", last_error: "Google stopped sharing your calendar with Practice. Connect again to carry on syncing." })
        .eq("workspace_id", wsId).eq("provider", "google")
      return null
    }
  }
  return {
    admin, wsId, token,
    account: accountOf(row.account_label),
    timeZone: (row.workspaces as unknown as { timezone: string }).timezone,
    state: (row.sync_state ?? {}) as SyncState,
  }
}

const accountOf = (label: string | null) => label || "primary"

async function saveState(c: Connection, patch: SyncState) {
  must(await c.admin.rpc("merge_sync_state", { p_workspace: c.wsId, p_provider: "google", p_patch: patch }))
  c.state = { ...c.state, ...patch }
}

async function apply(c: Connection, events: IncomingEvent[], window: { from: string; to: string }, full = false, started = new Date()) {
  must(await c.admin.rpc("apply_google_events", {
    p_workspace: c.wsId, p_account: c.account, p_events: events, p_from: window.from, p_to: window.to, p_full: full, p_started: started.toISOString(),
  }))
}

// ---- Practice to Google ----

/** ok: Google has it. later: it'll be sent by the next sync. rejected: Google won't take it. no_meet: saved without a Meet link. */
export type PushResult = "ok" | "off" | "later" | "rejected" | "no_meet"

async function push(c: Connection, eventId: string): Promise<PushResult> {
  const { data: row } = must(await c.admin.from("events")
    .select("id, title, starts_at, ends_at, all_day, location, meet_url, google_meet, google_event_id, google_dirty, status, updated_at")
    .eq("id", eventId).eq("workspace_id", c.wsId).maybeSingle())
  if (!row?.google_dirty) return "ok"
  const ownId = googleIdFor(row.id)
  const url = (id: string) => `${CALENDAR}/${encodeURIComponent(id)}`
  const table = () => c.admin.from("events")

  /** Records what Google has now, unless the event was changed again meanwhile: then it stays waiting. */
  const settle = async (link: Partial<{ google_event_id: string; google_calendar_id: string; google_etag: string | null; google_updated_at: string | null }>, rest: Partial<{ meet_url: string | null; google_meet: string }> = {}) => {
    const { data } = must(await table().update({ ...link, ...rest, google_dirty: false }).eq("id", row.id).eq("updated_at", row.updated_at).select("id"))
    if (!data?.length && Object.keys(link).length) must(await table().update(link).eq("id", row.id))
  }

  try {
    if (row.status === "cancelled") {
      await google(c.token, "DELETE", url(row.google_event_id ?? ownId)).catch((e) => {
        if (!(e instanceof GoogleError && (e.status === 404 || e.status === 410))) throw e
      })
      await settle({})
      return "ok"
    }

    // Always 1, so Google reads conferenceData. Leaving conferenceData out keeps whatever is there.
    const v = "?conferenceDataVersion=1"
    const send = async (body: object): Promise<GoogleEvent> => {
      const isStatus = (e: unknown, ...codes: number[]) => e instanceof GoogleError && codes.includes(e.status)
      if (row.google_event_id) {
        try {
          return await google<GoogleEvent>(c.token, "PATCH", url(row.google_event_id) + v, body)
        } catch (e) {
          if (!isStatus(e, 404, 410)) throw e
        }
      }
      try {
        return await google<GoogleEvent>(c.token, "POST", CALENDAR + v, { id: ownId, ...body })
      } catch (e) {
        // Already there: from getting its Meet link, or an earlier try whose answer never arrived.
        if (!isStatus(e, 409)) throw e
        return google<GoogleEvent>(c.token, "PATCH", url(ownId) + v, { ...body, ...draftMark(false) })
      }
    }

    let result: PushResult = "ok"
    let saved: GoogleEvent
    try {
      saved = await send(toGoogle(row, c.timeZone))
    } catch (e) {
      // Some work accounts have Meet turned off: keep the event, without the link.
      if (!(e instanceof GoogleError && e.status === 400 && row.google_meet === "create")) throw e
      saved = await send(toGoogle({ ...row, google_meet: "none" }, c.timeZone))
      result = "no_meet"
    }
    const link = conferenceLink(saved)
    await settle(
      { google_event_id: saved.id, google_calendar_id: c.account, google_etag: saved.etag ?? null, google_updated_at: saved.updated ?? null },
      link ? { meet_url: link, google_meet: "linked" }
        // Google is still making the link: it arrives with the next pull.
        : { google_meet: result === "ok" && row.google_meet === "create" ? "create" : "none" },
    )
    return result
  } catch (e) {
    if (!(e instanceof GoogleError) || e.temporary) {
      console.error("Google push will be retried", e)
      return "later"
    }
    // Not allowed, usually someone else's meeting: go back to what Google has.
    console.error("Google push rejected", e)
    await settle({ google_updated_at: null })
    if (row.google_event_id) {
      const theirs = await google<GoogleEvent>(c.token, "GET", url(row.google_event_id)).catch(() => null)
      const event = theirs && fromGoogle(theirs, c.timeZone)
      if (event) await apply(c, [event], { from: row.starts_at, to: row.ends_at })
    }
    return "rejected"
  }
}

/** Sends one changed event to Google. Never throws: the change is already saved in Practice. */
export async function pushEvent(wsId: string, eventId: string): Promise<PushResult> {
  try {
    const c = await connect(wsId)
    return c ? await push(c, eventId) : "off"
  } catch (e) {
    console.error("Google push will be retried", e)
    return "later"
  }
}

// ---- Meet links for events still being written ----

export type MeetDraft = { id: string; link: string } | { error: "off" | "no_meet" | "failed" }

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Makes a Meet link before its event is saved. Google only gives links to events, so this puts a draft in the
 * calendar under the ID the event will have. Saving fills it in; discardMeetDraft takes it away.
 */
export async function makeMeetDraft(wsId: string, e: { title: string; starts_at: string; ends_at: string }): Promise<MeetDraft> {
  try {
    const c = await connect(wsId)
    if (!c) return { error: "off" }
    const id = randomUUID()
    const row = { ...e, id, all_day: false, location: null, meet_url: null, google_meet: "create", updated_at: new Date().toISOString() }
    let g = await google<GoogleEvent>(c.token, "POST", `${CALENDAR}?conferenceDataVersion=1`, { id: googleIdFor(id), ...toGoogle(row, c.timeZone), ...draftMark(true) })
    // Usually there at once, but Google may take a moment over it.
    for (let i = 0; i < 4 && !conferenceLink(g); i++) {
      await wait(500)
      g = await google<GoogleEvent>(c.token, "GET", `${CALENDAR}/${g.id}`)
    }
    const link = conferenceLink(g)
    if (link) return { id, link }
    await discardMeetDraft(wsId, id)
    return { error: "no_meet" }
  } catch (e) {
    console.error("Google Meet link failed", e)
    return { error: e instanceof GoogleError && e.status === 400 ? "no_meet" : "failed" }
  }
}

/** Takes away a draft whose form was closed. Only ever a draft: once it's been saved this does nothing. */
export async function discardMeetDraft(wsId: string, id: string) {
  try {
    const c = await connect(wsId)
    if (!c) return
    const url = `${CALENDAR}/${googleIdFor(id)}`
    if (isDraft(await google<GoogleEvent>(c.token, "GET", url))) await google(c.token, "DELETE", url)
  } catch (e) {
    console.error("Google Meet draft left for the next sync", e)
  }
}

/** Drafts left behind by a closed tab, once nobody can still be writing them. */
async function clearOldDrafts(c: Connection) {
  const { items } = await google<Page>(c.token, "GET", `${CALENDAR}?${new URLSearchParams({ privateExtendedProperty: DRAFT_QUERY, maxResults: "50" })}`)
  for (const g of items ?? []) {
    if (isDraft(g) && g.status !== "cancelled" && Date.parse(g.updated ?? "") < Date.now() - DAY) await google(c.token, "DELETE", `${CALENDAR}/${g.id}`)
  }
}

async function pushWaiting(c: Connection) {
  const { data } = must(await c.admin.from("events").select("id").eq("workspace_id", c.wsId).eq("google_dirty", true).order("starts_at").limit(200))
  const ids = (data ?? []).map((e) => e.id)
  // A few at a time, to stay well inside Google's limits.
  for (let i = 0; i < ids.length; i += 4) {
    const results = await Promise.all(ids.slice(i, i + 4).map((id) => push(c, id)))
    if (results.includes("later")) return
  }
}

// ---- Google to Practice ----

type Page = { items?: GoogleEvent[]; nextPageToken?: string; nextSyncToken?: string }

async function fetchChanges(c: Connection, params: Record<string, string>) {
  const events: IncomingEvent[] = []
  let pageToken: string | undefined
  for (let page = 0; page < 40; page++) {
    const q = new URLSearchParams({ singleEvents: "true", showDeleted: "true", maxResults: "2500", ...params, ...(pageToken ? { pageToken } : {}) })
    const res = await google<Page>(c.token, "GET", `${CALENDAR}?${q}`)
    for (const g of res.items ?? []) {
      const e = fromGoogle(g, c.timeZone)
      if (e) events.push(e)
    }
    pageToken = res.nextPageToken
    if (!pageToken) return { events, syncToken: res.nextSyncToken ?? null }
  }
  throw new Error("Google Calendar sent too many pages")
}

async function pull(c: Connection) {
  const { syncToken, from, to, fullAt } = c.state
  if (syncToken && from && to && Date.now() - (fullAt ?? 0) < WINDOW.renew) {
    try {
      const changes = await fetchChanges(c, { syncToken })
      if (changes.events.length) { await apply(c, changes.events, { from, to }); refreshPhones(c.wsId, true) }
      await saveState(c, { syncToken: changes.syncToken, syncedAt: Date.now() })
      return
    } catch (e) {
      // 410: the token is too old, so start again from everything.
      if (!(e instanceof GoogleError && e.status === 410)) throw e
    }
  }
  const started = new Date()
  const window = { from: new Date(started.getTime() - WINDOW.back).toISOString(), to: new Date(started.getTime() + WINDOW.ahead).toISOString() }
  const all = await fetchChanges(c, { timeMin: window.from, timeMax: window.to })
  await apply(c, all.events, window, true, started)
  refreshPhones(c.wsId, true)
  await saveState(c, { ...window, syncToken: all.syncToken, fullAt: started.getTime(), syncedAt: Date.now() })
}

// ---- Google's calls to say something changed ----

const sign = (wsId: string) => createHmac("sha256", process.env.GOOGLE_CLIENT_SECRET!).update(`calendar:${wsId}`).digest("base64url")

/** The practice a call is about, if it carries the token Practice gave Google for it. */
export function workspaceFromChannelToken(token: string | null) {
  const [wsId, mac] = (token ?? "").split(".")
  if (!wsId || !mac || !googleConfigured()) return null
  const a = Buffer.from(mac)
  const b = Buffer.from(sign(wsId))
  return a.length === b.length && timingSafeEqual(a, b) ? wsId : null
}

const stopChannel = (token: string, ch: Channel) =>
  google(token, "POST", `${API}/channels/stop`, { id: ch.id, resourceId: ch.resourceId }).catch(() => {})

/** Google's calls last a week and don't renew themselves. They need a public address, so not on localhost. */
async function renewChannel(c: Connection) {
  const old = c.state.channel
  if (!env.siteUrl.startsWith("https://") || (old && old.expiresAt > Date.now() + 3 * DAY)) return
  const ch = await google<{ id: string; resourceId: string; expiration?: string }>(c.token, "POST", `${CALENDAR}/watch`, {
    id: randomUUID(), type: "web_hook", address: new URL("/api/webhooks/google", env.siteUrl).toString(), token: `${c.wsId}.${sign(c.wsId)}`,
  })
  await saveState(c, { channel: { id: ch.id, resourceId: ch.resourceId, expiresAt: Number(ch.expiration) || Date.now() + 7 * DAY } })
  if (old) await stopChannel(c.token, old)
}

// ---- The whole thing ----

/** Sends what's waiting, then brings in what's changed. Safe to run at any time, or twice at once. */
export async function syncGoogle(wsId: string) {
  const c = await connect(wsId)
  if (!c) return false
  await pushWaiting(c)
  await pull(c)
  await clearOldDrafts(c).catch((e) => console.error("Google drafts not cleared", e))
  // Without Google's calls the sync still works, only less promptly.
  await renewChannel(c).catch((e) => console.error("Google watch failed", e))
  return true
}

/** Straight after connecting: links this account's events, then syncs for the first time. */
export async function startGoogleSync(wsId: string, email: string | null) {
  must(await createServiceClient().rpc("prepare_google_events", { p_workspace: wsId, p_account: accountOf(email) }))
  await syncGoogle(wsId)
}

/** Finishes connecting: swaps Google's code for tokens, keeps them in Vault, and brings their events in. `calendar`: they unticked it. */
export async function connectGoogle(wsId: string, code: string): Promise<"connected" | "calendar" | "failed"> {
  let email: string | null = null
  try {
    const t = await exchangeGoogleCode(code)
    if (!t.refresh_token) return "failed"
    const scopes = t.scope.split(" ")
    if (!scopes.includes(CALENDAR_SCOPE)) return "calendar"
    const secret: Secret = { refresh_token: t.refresh_token, access_token: t.access_token, expires_at: Date.now() + t.expires_in * 1000 }
    email = emailFromIdToken(t.id_token)
    must(await createServiceClient().rpc("store_integration_secret", {
      p_workspace: wsId, p_provider: "google", p_secret: JSON.stringify(secret), p_label: email ?? "", p_scopes: scopes,
    }))
  } catch (e) {
    console.error("Google connect failed", e)
    return "failed"
  }
  // Their events are there when they land back in Practice. If this fails, opening the calendar tries again.
  await startGoogleSync(wsId, email).catch((e) => console.error("First Google sync failed", e))
  return "connected"
}

/** Syncs a calendar being looked at, if it hasn't been for a few minutes. */
export const isStale = (syncState: unknown) => Date.now() - ((syncState as SyncState | null)?.syncedAt ?? 0) > 5 * 60_000

export async function syncAllGoogle() {
  const { data } = must(await createServiceClient().from("integrations").select("workspace_id").eq("provider", "google").eq("status", "connected"))
  const all = (data ?? []).map((r) => r.workspace_id)
  let synced = 0
  for (let i = 0; i < all.length; i += 5) {
    const done = await Promise.allSettled(all.slice(i, i + 5).map(syncGoogle))
    for (const d of done) {
      if (d.status === "fulfilled") synced += d.value ? 1 : 0
      else console.error("Google sync failed", d.reason)
    }
  }
  return { synced, of: all.length }
}

/** Stops Google's calls, deletes the tokens and events that only came from Google, and gives up access. */
export async function disconnectGoogle(wsId: string) {
  const c = await connect(wsId).catch(() => null)
  if (c?.state.channel) await stopChannel(c.token, c.state.channel)
  const admin = createServiceClient()
  const { data } = must(await admin.rpc("drop_integration_secret", { p_workspace: wsId, p_provider: "google" }))
  must(await admin.rpc("forget_google_events", { p_workspace: wsId }))
  let token: string | undefined
  try { token = data ? JSON.parse(data).refresh_token : undefined } catch {}
  if (token) await revokeGoogle(token)
}

/** Read before deleting a practice (which deletes its tokens), to give up access afterwards. */
export async function googleRefreshToken(wsId: string) {
  return (await readSecret(createServiceClient(), wsId).catch(() => null))?.refresh_token ?? null
}
