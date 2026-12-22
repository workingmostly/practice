import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

/** The real sync, against every migration and a pretend Google Calendar. */
const state = vi.hoisted(() => ({ client: null as unknown }))
vi.mock("server-only", () => ({}))
vi.mock("@/lib/supabase/server", () => ({ createServiceClient: () => state.client }))

import { discardMeetDraft, disconnectGoogle, makeMeetDraft, pushEvent, startGoogleSync, syncGoogle, workspaceFromChannelToken } from "@/lib/google-calendar"

const JESS = "33333333-3333-4333-8333-333333333333"
const ACCOUNT = "jess@gmail.com"
let db: TestDb
let ws: string

/** Just enough of supabase-js, over PGlite. */
function clientFor(db: TestDb) {
  const plain = (v: unknown) => JSON.parse(JSON.stringify(v))
  const run = async (sql: string, args: unknown[]) => {
    await db.exec("set role service_role")
    try {
      return { data: plain((await db.query(sql, args)).rows) as Record<string, unknown>[], error: null }
    } catch (e) {
      return { data: null, error: { message: (e as Error).message } }
    } finally {
      await db.exec("reset role")
    }
  }
  return {
    async rpc(fn: string, args: Record<string, unknown>) {
      const names = Object.keys(args)
      const r = await run(`select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(", ")}) as r`, names.map((n) => (n === "p_events" || n === "p_patch" ? JSON.stringify(args[n]) : args[n])))
      return { data: r.data?.[0]?.r ?? null, error: r.error }
    },
    from(table: string) {
      const where: [string, unknown][] = []
      let set: Record<string, unknown> | null = null
      let tail = ""
      const exec = () => {
        const args: unknown[] = []
        const p = (v: unknown) => `$${args.push(v)}`
        const cond = () => (where.length ? ` where ${where.map(([c, v]) => `${c}::text = ${p(String(v))}`).join(" and ")}` : "")
        // Timestamps as text, with their microseconds, as PostgREST gives them.
        const cols = table === "events" ? "*, updated_at::text as updated_at" : "*, (select jsonb_build_object('timezone', w.timezone) from public.workspaces w where w.id = workspace_id) as workspaces"
        if (set) {
          const s = Object.entries(set).map(([k, v]) => `${k} = ${p(v)}`).join(", ")
          return run(`update public.${table} set ${s}${cond()} returning id`, args)
        }
        return run(`select ${cols} from public.${table}${cond()}${tail}`, args)
      }
      const q = {
        select: () => q,
        update: (v: Record<string, unknown>) => { set = v; return q },
        eq: (c: string, v: unknown) => { where.push([c, v]); return q },
        order: (c: string) => { tail += ` order by ${c}`; return q },
        limit: (n: number) => { tail += ` limit ${n}`; return q },
        maybeSingle: async () => { const r = await exec(); return { ...r, data: r.data?.[0] ?? null } },
        then: (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) => exec().then(ok, bad),
      }
      return q
    },
  }
}

type G = Record<string, unknown> & { id: string }
const fake = {
  events: new Map<string, G>(), changed: new Set<string>(), calls: [] as string[], clock: 0,
  fail: null as null | ((method: string, path: string, body: Record<string, unknown> | null) => [number, string?] | null),
  put(e: G) {
    const merged = { ...this.events.get(e.id), ...e, etag: `"${++this.clock}"`, updated: new Date(Date.now() + this.clock * 1000).toISOString() }
    this.events.set(e.id, merged)
    this.changed.add(e.id)
    return merged
  },
}
const json = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status })

vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
  const u = new URL(url)
  const method = init.method ?? "GET"
  if (u.host === "oauth2.googleapis.com") {
    fake.calls.push(`${method} ${u.pathname}`)
    const f = fake.fail?.(method, u.pathname, null)
    return f ? json(f[0], { error: f[1] }) : json(200, { access_token: "new", expires_in: 3600 })
  }
  const path = u.pathname.replace("/calendar/v3", "")
  const body = init.body ? JSON.parse(String(init.body)) : null
  fake.calls.push(`${method} ${path}`)
  const f = fake.fail?.(method, path, body)
  if (f) return json(f[0], { error: { errors: [{ reason: f[1] ?? "" }] } })
  if (path === "/channels/stop") return json(204)
  if (path.endsWith("/watch")) return json(200, { id: body.id, resourceId: "res", expiration: String(Date.now() + 7 * 86_400_000) })
  const id = path.split("/events/")[1]
  if (method === "GET" && !id) {
    const token = u.searchParams.get("syncToken")
    if (token === "expired") return json(410, {})
    const items = [...fake.events.values()].filter((e) => !token || fake.changed.has(e.id))
    fake.changed.clear()
    return json(200, { items, nextSyncToken: "t" })
  }
  const withMeet = (b: Record<string, unknown>) => {
    const { conferenceData, ...rest } = b as { conferenceData?: unknown }
    return conferenceData ? { ...rest, hangoutLink: "https://meet.google.com/new" } : conferenceData === null ? { ...rest, hangoutLink: undefined } : rest
  }
  if (method === "POST") return fake.events.has(body.id) ? json(409, {}) : json(200, fake.put({ ...withMeet(body), id: body.id }))
  if (!fake.events.has(id)) return json(404, {})
  if (method === "GET") return json(200, fake.events.get(id))
  if (method === "DELETE") { fake.put({ id, status: "cancelled" }); return json(204) }
  return json(200, fake.put({ ...withMeet(body), id }))
})

const soon = (h: number) => new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000 + h * 3_600_000).toISOString()
const timed = (id: string, h: number, more = {}): G => ({ id, status: "confirmed", summary: id, start: { dateTime: soon(h) }, end: { dateTime: soon(h + 1) }, ...more })
const events = async () => (await db.query<Record<string, unknown>>(`select * from public.events order by starts_at, title`)).rows
const one = async (id: string) => (await db.query<Record<string, unknown>>(`select * from public.events where id = $1`, [id])).rows[0]
async function add(title: string, more: Record<string, unknown> = {}) {
  const v = { workspace_id: ws, title, starts_at: soon(24), ends_at: soon(25), google_dirty: true, ...more }
  const k = Object.keys(v)
  return (await db.query<{ id: string }>(`insert into public.events (${k.join(",")}) values (${k.map((_, i) => `$${i + 1}`).join(",")}) returning id`, Object.values(v))).rows[0].id
}
const connect = (expiresIn = 3_600_000, account = ACCOUNT) =>
  db.query(`select public.store_integration_secret($1, 'google', $2, $3, '{}')`, [ws, JSON.stringify({ refresh_token: "r", access_token: "a", expires_at: Date.now() + expiresIn }), account])
const integration = async () => (await db.query<{ status: string; last_error: string | null; sync_state: Record<string, unknown> }>(`select * from public.integrations`)).rows[0]

beforeAll(async () => {
  process.env.GOOGLE_CLIENT_ID = "id"
  process.env.GOOGLE_CLIENT_SECRET = "secret"
  process.env.SUPABASE_SECRET_KEY = "key"
  process.env.NEXT_PUBLIC_SITE_URL = "https://app.example.test"
  vi.spyOn(console, "error").mockImplementation(() => {})
  db = await createTestDb()
  state.client = clientFor(db)
  await createUser(db, JESS, "Jess Carter")
  ws = await asUser(db, JESS, async () => (await db.query<{ id: string }>(`select public.create_workspace('Jess', 'jess-s') as id`)).rows[0].id)
})
beforeEach(async () => {
  await db.exec(`delete from public.check_ins; delete from public.events; delete from public.integrations; delete from public.clients`)
  fake.events.clear(); fake.changed.clear(); fake.calls = []; fake.fail = null
  await connect()
})

describe("connecting", () => {
  it("brings Google's events in and sends what's still to come, once", async () => {
    fake.put(timed("dentist", 5))
    await add("Upcoming", { google_dirty: false })
    await add("Past", { starts_at: soon(-50), ends_at: soon(-49) })
    await startGoogleSync(ws, ACCOUNT)
    await syncGoogle(ws)
    expect((await events()).map((e) => [e.title, e.source, e.google_dirty])).toEqual([["Past", "practice", false], ["dentist", "google", false], ["Upcoming", "practice", false]])
    expect([...fake.events.values()].map((e) => e.summary)).toEqual(["dentist", "Upcoming"])
    expect(fake.calls.filter((c) => c.endsWith("/watch"))).toHaveLength(1)
    expect((await integration()).sync_state).toMatchObject({ syncToken: "t", channel: { resourceId: "res" } })
  })

  it("disconnecting removes plain imports, keeps used ones, and the same account links up again", async () => {
    fake.put(timed("dentist", 5)); fake.put(timed("sam", 6))
    const mine = await add("Mine")
    await startGoogleSync(ws, ACCOUNT)
    await db.query(`update public.events set kind = 'session' where title = 'sam'`)
    await disconnectGoogle(ws)
    expect((await events()).map((e) => e.title)).toEqual(["sam", "Mine"])
    expect(fake.calls).toEqual(expect.arrayContaining(["POST /channels/stop", "POST /revoke"]))
    await connect()
    await startGoogleSync(ws, ACCOUNT)
    expect((await events()).map((e) => e.title)).toEqual(["dentist", "sam", "Mine"])
    // A different account starts fresh, and cancels nothing.
    fake.events.clear()
    await connect(3_600_000, "other@gmail.com")
    await startGoogleSync(ws, "other@gmail.com")
    expect(await one(mine)).toMatchObject({ status: "confirmed", google_calendar_id: "other@gmail.com" })
    expect(fake.events.size).toBe(3)
  })
})

describe("Practice to Google", () => {
  it("makes a Meet link, keeps notes private, and takes the link off again", async () => {
    const id = await add("Check-in", { google_meet: "create", notes: "private" })
    expect(await pushEvent(ws, id)).toBe("ok")
    expect(await one(id)).toMatchObject({ meet_url: "https://meet.google.com/new", google_meet: "linked", google_dirty: false })
    expect(JSON.stringify([...fake.events.values()])).not.toContain("private")
    await db.query(`update public.events set meet_url = null, google_meet = 'remove', google_dirty = true where id = $1`, [id])
    await pushEvent(ws, id)
    expect(await one(id)).toMatchObject({ meet_url: null, google_meet: "none" })
    expect(fake.events.get(id.replaceAll("-", ""))?.hangoutLink).toBeUndefined()
  })

  it("keeps an event without a link when the account can't make Meet links", async () => {
    fake.fail = (_m, _p, b) => (b?.conferenceData ? [400, "invalid"] : null)
    const id = await add("Check-in", { google_meet: "create" })
    expect(await pushEvent(ws, id)).toBe("no_meet")
    expect(await one(id)).toMatchObject({ google_dirty: false, google_meet: "none", meet_url: null })
  })

  it("makes a Meet link before the event is saved, and saving fills in the same event", async () => {
    const made = await makeMeetDraft(ws, { title: "New event", starts_at: soon(24), ends_at: soon(25) })
    if ("error" in made) throw new Error(made.error)
    expect(made.link).toBe("https://meet.google.com/new")
    // Google tells Practice about the draft while the form's still open: it isn't an event yet.
    await syncGoogle(ws)
    expect(await events()).toEqual([])
    const id = await add("Consult: Sam", { id: made.id, meet_url: made.link, google_meet: "linked" })
    expect(await pushEvent(ws, id)).toBe("ok")
    await discardMeetDraft(ws, id)
    await syncGoogle(ws)
    expect(await events()).toMatchObject([{ id, title: "Consult: Sam", source: "practice", meet_url: made.link, google_meet: "linked", google_dirty: false, status: "confirmed" }])
    expect([...fake.events.values()]).toMatchObject([{ summary: "Consult: Sam", status: "confirmed", hangoutLink: made.link }])
  })

  it("takes the draft away if it's never saved, and says when Meet links aren't possible", async () => {
    const draft = () => makeMeetDraft(ws, { title: "New event", starts_at: soon(24), ends_at: soon(25) })
    const closed = await draft()
    if ("error" in closed) throw new Error(closed.error)
    await discardMeetDraft(ws, closed.id)
    const [g] = [...fake.events.values()]
    expect(g.status).toBe("cancelled")
    // Left behind by a closed tab: gone a day later, but not while someone may still be writing it.
    const left = await draft()
    if ("error" in left) throw new Error(left.error)
    const gid = left.id.replaceAll("-", "")
    await syncGoogle(ws)
    expect(fake.events.get(gid)?.status).toBe("confirmed")
    fake.events.get(gid)!.updated = new Date(Date.now() - 2 * 86_400_000).toISOString()
    await syncGoogle(ws)
    expect(fake.events.get(gid)?.status).toBe("cancelled")
    expect(await events()).toEqual([])
    fake.fail = (_m, _p, b) => (b?.conferenceData ? [400, "invalid"] : null)
    expect(await draft()).toEqual({ error: "no_meet" })
  })

  it("sends it later if Google is down, without making two", async () => {
    const id = await add("Session")
    fake.fail = () => [503]
    expect(await pushEvent(ws, id)).toBe("later")
    expect((await one(id)).google_dirty).toBe(true)
    // It did arrive, though the answer was lost.
    fake.fail = null
    fake.put(timed(id.replaceAll("-", ""), 24))
    await syncGoogle(ws)
    expect((await one(id)).google_dirty).toBe(false)
    expect(await events()).toHaveLength(1)
    expect(fake.events.size).toBe(1)
  })

  it("goes back to Google's version when Google refuses", async () => {
    fake.put(timed("team", 5))
    await syncGoogle(ws)
    const id = (await events())[0].id as string
    await db.query(`update public.events set title = 'Mine now', google_dirty = true where id = $1`, [id])
    fake.fail = (m) => (m === "PATCH" ? [403, "forbiddenForNonOrganizer"] : null)
    expect(await pushEvent(ws, id)).toBe("rejected")
    expect(await one(id)).toMatchObject({ title: "team", google_dirty: false })
  })

  it("cancelling deletes it in Google", async () => {
    const id = await add("Session")
    await pushEvent(ws, id)
    await db.query(`update public.events set status = 'cancelled', google_dirty = true where id = $1`, [id])
    expect(await pushEvent(ws, id)).toBe("ok")
    expect(fake.events.get(id.replaceAll("-", ""))?.status).toBe("cancelled")
  })
})

describe("Google to Practice", () => {
  it("moves a session and its check-in, and cancels both when deleted", async () => {
    const client = (await db.query<{ id: string }>(`insert into public.clients (workspace_id, name) values ($1, 'Sam') returning id`, [ws])).rows[0].id
    const id = await add("Check-in", { kind: "check_in", client_id: client })
    await db.query(`insert into public.check_ins (workspace_id, client_id, event_id, scheduled_at) values ($1, $2, $3, $4)`, [ws, client, id, soon(24)])
    await syncGoogle(ws)
    fake.put(timed(id.replaceAll("-", ""), 48, { summary: "Moved" }))
    await syncGoogle(ws)
    expect(await one(id)).toMatchObject({ title: "Moved", kind: "check_in", client_id: client })
    const checkIn = async () => (await db.query<{ status: string; scheduled_at: Date }>(`select * from public.check_ins`)).rows[0]
    expect((await checkIn()).scheduled_at.toISOString()).toBe(soon(48))
    fake.put({ id: id.replaceAll("-", ""), status: "cancelled" })
    await syncGoogle(ws)
    expect((await one(id)).status).toBe("cancelled")
    expect((await checkIn()).status).toBe("missed")
  })

  it("a deleted series takes its occurrences, and only its own", async () => {
    for (const id of ["abc_20270101T090000Z", "abc_20270102", "abc_R20270103T090000_20270103T090000Z", "abcd"]) fake.put(timed(id, 5))
    await syncGoogle(ws)
    fake.put({ id: "abc", status: "cancelled" })
    await syncGoogle(ws)
    expect((await events()).map((e) => e.title)).toEqual(["abc_R20270103T090000_20270103T090000Z", "abcd"])
  })

  it("a change waiting here wins, and late news doesn't undo newer", async () => {
    fake.put(timed("a", 5))
    await syncGoogle(ws)
    const id = (await events())[0].id as string
    await db.query(`update public.events set title = 'Local', google_dirty = true where id = $1`, [id])
    fake.put({ id: "a", summary: "Theirs" })
    await syncGoogle(ws)
    expect((await one(id)).title).toBe("Local")
    expect(fake.events.get("a")?.summary).toBe("Local")
    fake.events.set("a", { ...fake.events.get("a")!, summary: "Old", updated: "2020-01-01T00:00:00Z" })
    fake.changed.add("a")
    await syncGoogle(ws)
    expect((await one(id)).title).toBe("Local")
  })

  it("starts over when the sync token expires, dropping what's gone", async () => {
    fake.put(timed("a", 5)); fake.put(timed("b", 6))
    await syncGoogle(ws)
    await db.exec(`alter table public.events disable trigger events_touch; update public.events set updated_at = now() - interval '1 hour'; alter table public.events enable trigger events_touch;
      update public.integrations set sync_state = sync_state || '{"syncToken":"expired"}'`)
    fake.events.delete("a")
    await syncGoogle(ws)
    expect((await events()).map((e) => e.title)).toEqual(["b"])
    expect((await integration()).sync_state.syncToken).toBe("t")
  })
})

describe("access", () => {
  it("refreshes an old token, and says so when Google has ended access", async () => {
    await connect(-1)
    expect(await syncGoogle(ws)).toBe(true)
    expect(fake.calls[0]).toBe("POST /token")
    await connect(-1)
    fake.fail = (_m, p) => (p === "/token" ? [400, "invalid_grant"] : null)
    expect(await syncGoogle(ws)).toBe(false)
    expect(await integration()).toMatchObject({ status: "error", last_error: expect.stringContaining("Connect again") })
  })

  it("only believes calls carrying the token Practice gave Google", async () => {
    let token = ""
    const real = globalThis.fetch
    vi.stubGlobal("fetch", (u: string, i: RequestInit) => { if (u.endsWith("/watch")) token = JSON.parse(String(i.body)).token; return real(u, i) })
    await syncGoogle(ws)
    vi.stubGlobal("fetch", real)
    expect(workspaceFromChannelToken(token)).toBe(ws)
    for (const bad of [null, "", ws, `${ws}.nope`, `other.${token.split(".")[1]}`]) expect(workspaceFromChannelToken(bad)).toBeNull()
  })

  it("nobody signed in can call the sync's functions", async () => {
    await expect(asUser(db, JESS, () => db.query(`select public.forget_google_events($1)`, [ws]))).rejects.toThrow(/permission denied/)
    await expect(asUser(db, JESS, () => db.query(`select public.apply_google_events($1, 'a', '[]', now(), now())`, [ws]))).rejects.toThrow(/permission denied/)
  })
})
