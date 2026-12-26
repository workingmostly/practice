import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
const cache = vi.hoisted(() => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), updateTag: vi.fn(() => { throw new Error("only in a server action") }), cacheTag: vi.fn(), cacheLife: vi.fn() }))
vi.mock("next/cache", () => cache)
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }))
vi.mock("@/lib/data/plan", () => ({ getPlan: vi.fn() }))
vi.mock("@/lib/env", () => ({ env: {} }))

const db = vi.hoisted(() => ({ workspace: {} as Record<string, unknown>, rows: {} as Record<string, unknown>, writes: [] as { table: string; value: Record<string, unknown> }[], uploads: [] as { path: string; size: number; type: string }[], calls: [] as { name: string; args: unknown }[] }))
vi.mock("@/lib/dal", () => {
  const from = (table: string) => {
    const write = (value: Record<string, unknown>) => { db.writes.push({ table, value }); return q }
    const q: Record<string, unknown> = { data: db.rows[table] ?? null, error: null, update: write, upsert: write, maybeSingle: async () => ({ data: db.rows[table] ?? null, error: null }) }
    for (const k of ["select", "eq", "order", "in", "not"]) q[k] = () => q
    return q
  }
  const storage = { from: () => ({ upload: async (path: string, file: File) => { db.uploads.push({ path, size: file.size, type: file.type }); return { error: null } }, getPublicUrl: (path: string) => ({ data: { publicUrl: `https://img.test/${path}` } }) }) }
  return { getScope: async () => ({ supabase: { from, storage, rpc: async (name: string, args?: unknown) => { db.calls.push({ name, args }); return { data: null, error: null } } }, wsId: "w", workspace: db.workspace }), getUser: vi.fn(), hasAccess: vi.fn() }
})
vi.mock("@/lib/phone", async (real) => ({ ...(await real<object>()), forPhone: (work: unknown) => work }))

const profile = await import("@/app/api/phone/profile/route")
const form = await import("@/app/api/phone/profile/form/route")
const verify = await import("@/app/api/phone/profile/verify/route")
const photo = await import("@/app/api/phone/profile/photo/route")
type Route = (req: Request) => Promise<Record<string, unknown>>
const send = (route: unknown, body: unknown) => (route as Route)(new Request("http://localhost/x", { method: "PATCH", body: JSON.stringify(body) }))
const saved = () => Object.assign({}, ...db.writes.filter((w) => w.table === "workspaces").map((w) => w.value))

beforeEach(() => {
  vi.clearAllMocks()
  Object.assign(db, { writes: [], uploads: [], calls: [], rows: {} })
  db.workspace = { id: "w", role: "owner", handle: "jess", name: "Jess Carter", currency: "GBP", coaches: [], specialisms: ["Strength"], socials: { instagram: "jess" }, links: null, profile_published: true, offers_online: true, accepting_clients: false, logo_url: null, headline: null, bio: null, location: "Leeds, England", booking_url: null }
})

describe("the profile in the iPhone app", () => {
  it("is what's on the page, with a form even before one's been saved", async () => {
    db.rows.services = [{ id: "s1", name: "Online coaching", description: null, price_pence: 15000, billing_interval: "month", published: true }]
    const p = await (profile.GET as unknown as Route)(new Request("http://localhost/x"))
    expect(p).toMatchObject({ published: true, url: "https://ourpractice.co/jess", name: "Jess Carter", online: true, accepting: false, tags: ["Strength"], links: [], socials: { instagram: "jess" } })
    expect(p.services).toEqual([{ id: "s1", name: "Online coaching", price: "£150/mo", on: true }])
    expect(p.form).toMatchObject({ on: true, title: "Work with me", questions: [{ id: "name", options: [] }, { id: "email" }] })
  })

  it("changes only what was sent, and the public page straight away", async () => {
    await send(profile.PATCH, { headline: " Strength coach ", bio: "" })
    expect(db.writes).toEqual([{ table: "workspaces", value: { headline: "Strength coach", bio: null } }])
    expect(cache.revalidateTag).toHaveBeenCalledWith("profile:jess", { expire: 0 })
    db.writes = []
    await send(profile.PATCH, { accepting: true })
    expect(db.writes).toEqual([{ table: "workspaces", value: { accepting_clients: true } }])
  })

  it("tidies links and socials the way people type them", async () => {
    await send(profile.PATCH, { bookingUrl: "calendly.com/jess", links: [{ label: "Shop", url: "jess.shop" }, { label: "", url: " " }], socials: { instagram: "@jess.lifts", youtube: "@jess", whatsapp: "+44 7700  900123", other: "x" } })
    expect(saved()).toEqual({
      booking_url: "https://calendly.com/jess", links: [{ label: "Shop", url: "https://jess.shop" }],
      socials: { instagram: "jess.lifts", youtube: "https://www.youtube.com/@jess", whatsapp: "+44 7700 900123" },
    })
    await send(profile.PATCH, { bookingUrl: null })
    expect(saved().booking_url).toBeNull()
  })

  it("refuses what the website would", async () => {
    await expect(send(profile.PATCH, { name: "  " })).rejects.toMatchObject({ status: 422, message: "Add your practice name." })
    await expect(send(profile.PATCH, { bookingUrl: "javascript:alert(1)" })).rejects.toMatchObject({ status: 422 })
    await expect(send(profile.PATCH, { links: [{ label: "", url: "jess.shop" }] })).rejects.toMatchObject({ message: "Give each link a label." })
    await expect(send(profile.PATCH, { tags: Array(13).fill("a") })).rejects.toMatchObject({ status: 422 })
    for (const body of [{}, { handle: "someone" }, { published: "yes" }, { profile_powered_by: false }]) await expect(send(profile.PATCH, body)).rejects.toMatchObject({ status: 400 })
    db.workspace.role = "coach"
    await expect(send(profile.PATCH, { headline: "Hi" })).rejects.toMatchObject({ status: 403 })
    await expect(send(form.PATCH, {})).rejects.toMatchObject({ status: 403 })
    expect(db.writes).toEqual([])
  })

  it("saves the form, keeping the questions a reply needs", async () => {
    const name = { id: "name", label: "Your name", type: "short", required: true, options: [] }, email = { id: "email", label: "Email", type: "email", required: true, options: [] }
    const all = { on: false, title: "Work with me", intro: " ", thanks: "Thanks!", questions: [name, email, { id: "q_1", label: "How often?", type: "select", required: false, options: ["Once ", "", "Twice"] }] }
    await send(form.PATCH, all)
    expect(db.writes[0]).toMatchObject({ table: "intake_forms", value: { published: false, intro: null, success_message: "Thanks!", fields: [{ id: "name", label: "Your name", type: "short", required: true }, { id: "email" }, { options: ["Once", "Twice"] }] } })
    await expect(send(form.PATCH, { ...all, questions: [name] })).rejects.toMatchObject({ message: "The form must keep the name and email questions." })
    await expect(send(form.PATCH, { ...all, questions: [name, email, { id: "q_1", label: "How often?", type: "select", required: false }] })).rejects.toMatchObject({ message: "Choice questions need at least one option." })
  })

  it("takes a new photo, and takes it away", async () => {
    const { url } = await send(photo.POST, { image: Buffer.from("a picture").toString("base64") })
    expect(db.uploads).toMatchObject([{ size: 9, type: "image/jpeg" }])
    expect(saved().logo_url).toBe(url)
    await send(profile.PATCH, { logoUrl: null })
    expect(saved().logo_url).toBeNull()
    // Only the website's own upload can set one.
    await expect(send(profile.PATCH, { logoUrl: "https://elsewhere.test/x.jpg" })).rejects.toMatchObject({ status: 400 })
  })

  it("says where the tick has got to, and asks for it", async () => {
    const get = () => (profile.GET as unknown as Route)(new Request("http://localhost/x"))
    expect((await get()).check).toMatchObject({ status: "unverified", note: null })
    db.rows.identity_checks = { status: "rejected", evidence: "Instagram", requested_at: "2026-12-01T09:00:00Z", reviewed_at: "2026-12-02T09:00:00Z", review_note: "Send a link?", checked_name: "Jess Carter" }
    expect((await get()).check).toMatchObject({ status: "rejected", evidence: "Instagram", note: "Send a link?" })

    await send(verify.POST, { evidence: " instagram.com/jess " })
    expect(db.calls).toMatchObject([{ name: "request_identity_check" }])
    expect(JSON.stringify(db.calls[0].args)).toContain("instagram.com/jess")
    await send(verify.DELETE, {})
    expect(db.calls[1]).toMatchObject({ name: "withdraw_identity_check" })

    db.calls = []
    await expect(send(verify.POST, { evidence: 5 })).rejects.toMatchObject({ status: 422 })
    db.workspace.role = "coach"
    await expect(send(verify.POST, { evidence: "instagram.com/jess" })).rejects.toMatchObject({ status: 422 })
    expect(db.calls).toEqual([])
  })
})
