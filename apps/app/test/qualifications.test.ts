import { beforeAll, describe, expect, it } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const ADMIN = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"

let db: TestDb
let ws: string
let otherWs: string

type Q = { id: string; status: string; verified_method: string | null; reviewed_by: string | null; reviewed_at: string | null; requested_at: string | null; review_note: string | null }
type Profile = {
  theme: { accent: string; background: string; button_shape: string; button_fill: string; font: string }
  qualifications: Record<string, unknown>[]
}

const add = (title: string, extra: Record<string, unknown> = {}) =>
  asUser(db, COACH, async () => {
    const cols = { workspace_id: ws, title, awarding_body: "Active IQ", year: 2021, ...extra }
    const keys = Object.keys(cols)
    const { rows } = await db.query<Q>(
      `insert into public.qualifications (${keys.join(", ")}) values (${keys.map((_, i) => `$${i + 1}`).join(", ")}) returning *`,
      Object.values(cols),
    )
    return rows[0]
  })
const get = async (id: string) => (await db.query<Q>(`select * from public.qualifications where id = $1`, [id])).rows[0]
const asCoach = (sql: string, params: unknown[] = []) => asUser(db, COACH, () => db.query(sql, params))
const review = (id: string, decision: string, method: string | null, note: string | null = null) =>
  asUser(db, ADMIN, () => db.query(`select public.admin_review_qualification($1, $2, $3, $4)`, [id, decision, method, note]))
const profile = async (handle = "rob") =>
  (await asUser(db, null, () => db.query<{ p: Profile }>(`select public.get_public_profile($1) as p`, [handle]))).rows[0].p

beforeAll(async () => {
  db = await createTestDb()
  await createUser(db, COACH, "Rob Coach")
  await createUser(db, OTHER, "Other Coach")
  await createUser(db, ADMIN, "Practice Admin")
  await db.query(`insert into public.platform_admins (user_id) values ($1) on conflict do nothing`, [ADMIN])
  ws = await asUser(db, COACH, async () => (await db.query<{ id: string }>(`select public.create_workspace('Rob Coaching', 'rob') as id`)).rows[0].id)
  otherWs = await asUser(db, OTHER, async () => (await db.query<{ id: string }>(`select public.create_workspace('Other PT', 'other-pt') as id`)).rows[0].id)
  await db.query(`update public.workspaces set profile_published = true where id = $1`, [ws])
})

describe("branding", () => {
  it("defaults to the look profiles had before", async () => {
    expect((await profile()).theme).toEqual({ appearance: "system", accent: "#111111", background: "grid", button_shape: "rounded", button_fill: "filled", font: "modern", cover_url: null, page_color: null, page_pattern: "plain", powered_by: true })
  })

  it("lets the owner change it, within the presets", async () => {
    await asCoach(`update public.workspaces set profile_accent = '#2f6b4f', profile_appearance = 'dark', profile_background = 'dots', profile_button_fill = 'outline' where id = $1`, [ws])
    expect((await profile()).theme).toMatchObject({ accent: "#2f6b4f", appearance: "dark", background: "dots", button_fill: "outline" })
    await expect(asCoach(`update public.workspaces set profile_background = 'neon' where id = $1`, [ws])).rejects.toThrow()
    await expect(asCoach(`update public.workspaces set profile_appearance = 'neon' where id = $1`, [ws])).rejects.toThrow()
    await expect(asCoach(`update public.workspaces set profile_accent = 'red' where id = $1`, [ws])).rejects.toThrow()
  })

  it("can't be changed by another coach", async () => {
    await asUser(db, OTHER, () => db.query(`update public.workspaces set profile_accent = '#ff0000' where id = $1`, [ws]))
    expect((await profile()).theme.accent).toBe("#2f6b4f")
  })
})

describe("qualifications", () => {
  it("can only be added and seen by the practice's own people", async () => {
    await add("Level 3 Personal Trainer")
    await expect(asUser(db, OTHER, () => db.query(`insert into public.qualifications (workspace_id, title, awarding_body) values ($1, 'Fake', 'Nobody')`, [ws]))).rejects.toThrow()
    const seen = await asUser(db, OTHER, () => db.query(`select * from public.qualifications where workspace_id = $1`, [ws]))
    expect(seen.rows).toHaveLength(0)
    const anon = await asUser(db, null, () => db.query(`select * from public.qualifications`))
    expect(anon.rows).toHaveLength(0)
  })

  it("never start out verified, whatever the coach sends", async () => {
    const q = await add("Level 2 Gym Instructor", { status: "verified", verified_method: "certificate", reviewed_by: COACH, reviewed_at: new Date().toISOString() })
    expect(q).toMatchObject({ status: "unverified", verified_method: null, reviewed_by: null, reviewed_at: null })
  })

  it("can't be marked verified by the coach", async () => {
    const q = await add("Kettlebell instructor")
    await asCoach(`update public.qualifications set status = 'verified', verified_method = 'register', reviewed_at = now(), reviewed_by = $2 where id = $1`, [q.id, COACH])
    expect(await get(q.id)).toMatchObject({ status: "unverified", verified_method: null, reviewed_at: null, reviewed_by: null })
  })

  it("keeps certificates inside the practice's own folder", async () => {
    await expect(add("Nutrition", { certificate_path: `${otherWs}/cert.pdf` })).rejects.toThrow()
    await expect(add("Nutrition", { certificate_path: `${ws}/cert.pdf` })).resolves.toBeTruthy()
  })

  it("only accept https register links", async () => {
    await expect(add("Something", { register_url: "javascript:alert(1)" })).rejects.toThrow()
    await expect(add("Something", { register_url: "http://example.com" })).rejects.toThrow()
  })
})

describe("verification", () => {
  let q: Q

  it("starts with the coach asking for a check", async () => {
    q = await add("Registered Nutritionist", { register_url: "https://www.associationfornutrition.org/register/search-the-register", certificate_number: "RN1234" })
    await asCoach(`update public.qualifications set status = 'pending' where id = $1`, [q.id])
    const pending = await get(q.id)
    expect(pending.status).toBe("pending")
    expect(pending.requested_at).not.toBeNull()
  })

  it("is only for Practice admins", async () => {
    await expect(asUser(db, COACH, () => db.query(`select public.admin_review_qualification($1, 'verified', 'register', null)`, [q.id]))).rejects.toThrow(/admins/)
    await expect(asUser(db, COACH, () => db.query(`select * from public.admin_qualifications()`))).rejects.toThrow(/admins/)
    await expect(asUser(db, null, () => db.query(`select * from public.admin_qualifications()`))).rejects.toThrow()
    await expect(asUser(db, COACH, () => db.query(`select * from public.qualification_reviews`))).resolves.toMatchObject({ rows: [] })
  })

  it("lists requests for admins, oldest first", async () => {
    const { rows } = await asUser(db, ADMIN, () => db.query<{ id: string; practice: string; status: string }>(`select * from public.admin_qualifications()`))
    expect(rows[0]).toMatchObject({ id: q.id, practice: "Rob Coaching", status: "pending" })
  })

  it("needs a way it was checked that exists", async () => {
    await expect(review(q.id, "verified", null)).rejects.toThrow(/how it was checked/)
    await expect(review(q.id, "verified", "certificate")).rejects.toThrow(/no certificate/)
  })

  it("records who verified it, when and how", async () => {
    await review(q.id, "verified", "register", "On the UKVRN register")
    expect(await get(q.id)).toMatchObject({ status: "verified", verified_method: "register", reviewed_by: ADMIN, review_note: "On the UKVRN register" })
    const log = await db.query(`select decision, method, reviewed_by from public.qualification_reviews where qualification_id = $1`, [q.id])
    expect(log.rows).toEqual([{ decision: "verified", method: "register", reviewed_by: ADMIN }])
  })

  it("shows on the public page as verified, without the private details", async () => {
    const shown = (await profile()).qualifications.find((x) => x.title === "Registered Nutritionist")!
    expect(shown).toMatchObject({ verified: true, verified_method: "register", awarding_body: "Active IQ" })
    expect(shown.verified_at).toBeTruthy()
    expect(Object.keys(shown)).not.toContain("certificate_number")
    expect(Object.keys(shown)).not.toContain("certificate_path")
    expect(JSON.stringify(shown)).not.toContain(ADMIN)
    const others = (await profile()).qualifications.filter((x) => x.title !== "Registered Nutritionist")
    expect(others.every((x) => x.verified === false && x.verified_at === null)).toBe(true)
  })

  it("survives harmless edits, like hiding it or moving it", async () => {
    await asCoach(`update public.qualifications set position = 5, published = false where id = $1`, [q.id])
    expect((await get(q.id)).status).toBe("verified")
    expect((await profile()).qualifications.find((x) => x.title === "Registered Nutritionist")).toBeUndefined()
    await asCoach(`update public.qualifications set published = true where id = $1`, [q.id])
  })

  it("is lost when the coach changes what was checked", async () => {
    await asCoach(`update public.qualifications set year = 2015 where id = $1`, [q.id])
    expect(await get(q.id)).toMatchObject({ status: "unverified", verified_method: null, reviewed_by: null, reviewed_at: null })
    const log = await db.query(`select count(*)::int as n from public.qualification_reviews where qualification_id = $1`, [q.id])
    expect(log.rows[0]).toEqual({ n: 1 })
  })

  it("can be rejected with a note, and asked for again", async () => {
    await asCoach(`update public.qualifications set status = 'pending' where id = $1`, [q.id])
    await review(q.id, "rejected", null, "Couldn't find you on the register")
    expect(await get(q.id)).toMatchObject({ status: "rejected", review_note: "Couldn't find you on the register", reviewed_by: ADMIN })
    await asCoach(`update public.qualifications set status = 'verified' where id = $1`, [q.id])
    expect((await get(q.id)).status).toBe("rejected")
    await asCoach(`update public.qualifications set status = 'pending' where id = $1`, [q.id])
    expect(await get(q.id)).toMatchObject({ status: "pending", review_note: null, reviewed_by: null })
  })

  it("can be taken back by an admin", async () => {
    await review(q.id, "verified", "register")
    await review(q.id, "unverified", null)
    expect(await get(q.id)).toMatchObject({ status: "unverified", reviewed_by: null })
    const log = await db.query<{ decision: string }>(`select decision from public.qualification_reviews where qualification_id = $1 order by reviewed_at`, [q.id])
    expect(log.rows.map((r) => r.decision)).toEqual(["verified", "rejected", "verified", "unverified"])
  })
})
