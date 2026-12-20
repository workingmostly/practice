import { beforeAll, describe, expect, it } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const ADMIN = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"

let db: TestDb
let ws: string

type Check = { status: string; evidence: string | null; requested_at: string | null; checked_name: string | null; reviewed_by: string | null; reviewed_at: string | null; review_note: string | null }

const check = async () => (await db.query<Check>(`select * from public.identity_checks where workspace_id = $1`, [ws])).rows[0]
const ask = (evidence: string, who = COACH) => asUser(db, who, () => db.query(`select public.request_identity_check($1, $2)`, [ws, evidence]))
const review = (decision: string, note: string | null = null, who = ADMIN) =>
  asUser(db, who, () => db.query(`select public.admin_review_identity($1, $2, $3)`, [ws, decision, note]))
const verifiedAt = async () =>
  (await asUser(db, null, () => db.query<{ v: string | null }>(`select public.get_public_profile('vera') ->> 'verified_at' as v`))).rows[0].v

beforeAll(async () => {
  db = await createTestDb()
  await createUser(db, COACH, "Vera Coach")
  await createUser(db, OTHER, "Other Coach")
  await createUser(db, ADMIN, "Practice Admin")
  await db.query(`insert into public.platform_admins (user_id) values ($1) on conflict do nothing`, [ADMIN])
  ws = await asUser(db, COACH, async () => (await db.query<{ id: string }>(`select public.create_workspace('Vera Strength', 'vera') as id`)).rows[0].id)
  await asUser(db, OTHER, () => db.query(`select public.create_workspace('Other PT', 'other-pt')`))
  await db.query(`update public.workspaces set profile_published = true where id = $1`, [ws])
})

describe("identity checks", () => {
  it("start unverified, and the profile shows no tick", async () => {
    expect(await check()).toBeUndefined()
    expect(await verifiedAt()).toBeNull()
  })

  it("can't be written by the coach directly", async () => {
    await expect(asUser(db, COACH, () => db.query(`insert into public.identity_checks (workspace_id, status, reviewed_at, checked_name) values ($1, 'verified', now(), 'Vera Strength')`, [ws]))).rejects.toThrow()
    expect(await check()).toBeUndefined()
  })

  it("are asked for by the owner, saying how we can check", async () => {
    await expect(ask("   ")).rejects.toThrow(/how we can check/)
    await expect(ask("I'm real", OTHER)).rejects.toThrow(/owner/)
    await ask("instagram.com/verastrength, and I'm on the CIMSPA register")
    expect(await check()).toMatchObject({ status: "pending", evidence: "instagram.com/verastrength, and I'm on the CIMSPA register" })
    expect((await check()).requested_at).not.toBeNull()
  })

  it("are only seen by the practice and Practice's admins", async () => {
    const own = await asUser(db, COACH, () => db.query(`select status from public.identity_checks`))
    expect(own.rows).toEqual([{ status: "pending" }])
    const other = await asUser(db, OTHER, () => db.query(`select * from public.identity_checks`))
    expect(other.rows).toHaveLength(0)
    await expect(asUser(db, COACH, () => db.query(`select * from public.admin_identity_checks()`))).rejects.toThrow(/admins/)
    const { rows } = await asUser(db, ADMIN, () => db.query<{ practice: string; owner_name: string; status: string }>(`select * from public.admin_identity_checks()`))
    expect(rows[0]).toMatchObject({ practice: "Vera Strength", owner_name: "Vera Coach", status: "pending" })
  })

  it("are decided only by admins, and rejecting needs a note", async () => {
    await expect(review("verified", null, COACH)).rejects.toThrow(/admins/)
    await expect(review("rejected")).rejects.toThrow(/note/)
    await review("rejected", "We couldn't find your Instagram")
    expect(await check()).toMatchObject({ status: "rejected", review_note: "We couldn't find your Instagram", reviewed_by: ADMIN })
    expect(await verifiedAt()).toBeNull()
  })

  it("can be asked for again after a rejection", async () => {
    await ask("instagram.com/vera.strength (with a dot)")
    expect(await check()).toMatchObject({ status: "pending", review_note: null, reviewed_by: null })
  })

  it("put a tick on the public profile, with nothing else about the check", async () => {
    await review("verified", "Instagram matches")
    expect(await check()).toMatchObject({ status: "verified", checked_name: "Vera Strength", reviewed_by: ADMIN })
    expect(await verifiedAt()).toBeTruthy()
    const p = (await asUser(db, null, () => db.query<{ p: object }>(`select public.get_public_profile('vera') as p`))).rows[0].p
    expect(JSON.stringify(p)).not.toContain("Instagram matches")
    expect(JSON.stringify(p)).not.toContain(ADMIN)
    await expect(ask("again")).rejects.toThrow(/already verified/)
  })

  it("are lost when the practice is renamed", async () => {
    await asUser(db, COACH, () => db.query(`update public.workspaces set name = 'Totally Different PT' where id = $1`, [ws]))
    expect(await check()).toMatchObject({ status: "unverified", checked_name: null, reviewed_by: null })
    expect(await verifiedAt()).toBeNull()
  })

  it("can be withdrawn by the coach, and taken back by an admin", async () => {
    await ask("instagram.com/vera.strength")
    await asUser(db, COACH, () => db.query(`select public.withdraw_identity_check($1)`, [ws]))
    expect((await check()).status).toBe("unverified")
    await review("verified")
    await review("unverified")
    expect(await check()).toMatchObject({ status: "unverified", reviewed_by: null })
    const log = await db.query<{ decision: string }>(`select decision from public.identity_reviews where workspace_id = $1 order by reviewed_at`, [ws])
    expect(log.rows.map((r) => r.decision)).toEqual(["rejected", "verified", "verified", "unverified"])
  })
})
