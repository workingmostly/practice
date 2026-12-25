import { readFileSync } from "node:fs"
import { beforeAll, describe, expect, it } from "vitest"
import { addNotes, addStack, byTimeOfDay, countUses, doseLine, fromTemplate, GROUPS, Items, libraryFor, matches, newItem, parseDose, PLAN_TEMPLATES, readMore, toItems, usualUnit } from "@/lib/supplements"
import { gramsFor, NUTRITION_TEMPLATES } from "@/lib/nutrition-templates"
import { INFO } from "@/lib/supplement-info"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const creatine = { ...newItem({ id: "creatine", name: "Creatine" }), dose: "5 g" }
const fish = { ...newItem({ id: "omega-3", name: "Omega-3" }), when: "meal" as const }

describe("the supplement library", () => {
  const all = GROUPS.flatMap((g) => g.items)
  it("has each one once, with its own drawing and an Examine page", () => {
    const drawn = [...readFileSync("public/icons/supplements.svg", "utf8").matchAll(/symbol id="([^"]+)"/g)].map((m) => m[1])
    expect(new Set(all.map((s) => s.id)).size).toBe(all.length)
    expect([...all.map((s) => s.id), "custom"].sort()).toEqual(drawn.sort())
    expect(readMore({ id: "omega-3" })).toBe("https://examine.com/supplements/omega-3-fatty-acids/")
    expect(readMore({ id: "their-own", link: null })).toBeNull()
  })
  it("starts with the common ones, then follows what the coach uses", () => {
    const own = [{ id: "their-own", name: "Tart cherry", link_url: null }]
    const ids = (uses: Record<string, number>) => libraryFor(uses, own).flatMap((g) => g.items.map((s) => s.id))
    const top = (uses: Record<string, number>) => libraryFor(uses, own)[0].items.map((s) => s.id)
    expect(top({}).slice(0, 3)).toEqual(["creatine", "whey-protein", "omega-3"])
    expect(top({ zinc: 1 })[0]).toBe("zinc")
    // Once isn't often.
    expect(top({ betaine: 1 })).not.toContain("betaine")
    expect(top({ betaine: 2, "their-own": 5, zinc: 3 }).slice(0, 4)).toEqual(["their-own", "zinc", "betaine", "creatine"])
    expect(top({ betaine: 2, "their-own": 5 })).toHaveLength(12)
    // Everything's still there, once.
    for (const uses of [{}, { betaine: 2, "their-own": 5 }] as Record<string, number>[]) expect(ids(uses).sort()).toEqual([...all.map((s) => s.id), "their-own"].sort())
    expect(countUses([[creatine, fish], [creatine]])).toEqual({ creatine: 2, "omega-3": 1 })
  })
  it("says something about each one, without giving doses", () => {
    expect(Object.keys(INFO).sort()).toEqual(all.map((s) => s.id).sort())
    for (const i of Object.values(INFO)) expect(`${i.what} ${i.why} ${i.know}`).not.toMatch(/\d+ ?(g|mg|mcg|iu)\b/i)
    expect(libraryFor(null, []).map((g) => g.label)).toEqual(GROUPS.map((g) => g.label))
  })
  it("has templates to start from, with the doses left to the coach", () => {
    for (const t of PLAN_TEMPLATES) {
      const items = fromTemplate(t.key)!.items
      expect(items).toHaveLength(t.items.length)
      expect(items.every((i) => i.dose === "")).toBe(true)
      expect(Items.safeParse(items).success).toBe(true)
    }
    expect(fromTemplate("nope")).toBeUndefined()
  })
  it("has nutrition templates that add up, and turns calories into grams", () => {
    for (const { split: s } of NUTRITION_TEMPLATES) {
      expect(s.protein + s.carbs + s.fat).toBe(100)
      const g = gramsFor(2150, s)
      expect(Math.abs(g.protein_g * 4 + g.carbs_g * 4 + g.fat_g * 9 - 2150)).toBeLessThan(10)
    }
  })
  it("is found by its other names", () => {
    expect(all.filter((s) => matches(s, " fish oil")).map((s) => s.id)).toEqual(["omega-3"])
  })
})

describe("a list of supplements", () => {
  it("drops anything that isn't right, such as an unsafe link", () => {
    expect(toItems([creatine, { ...fish, link: "javascript:alert(1)" }, { ...fish, when: "midnight" }, null])).toEqual([creatine])
    expect(toItems("nope")).toEqual([])
  })
  it("takes doses by weight, not capsules", () => {
    expect(parseDose("2.5 g")).toEqual({ amount: "2.5", unit: "g" })
    for (const dose of ["2 capsules", "5", "5g", "1.2.3 mg"]) expect(Items.safeParse([{ ...creatine, dose }]).success).toBe(false)
    expect(Items.safeParse([creatine, { ...fish, dose: "" }]).success).toBe(true)
    expect(["creatine", "magnesium", "vitamin-d", "vitamin-b12", "their-own"].map(usualUnit)).toEqual(["g", "mg", "IU", "mcg", "mg"])
  })
  it("reads in the order of the day", () => {
    expect(byTimeOfDay([creatine, fish]).map((i) => i.id)).toEqual(["omega-3", "creatine"])
    expect(doseLine(creatine)).toBe("5 g · Every day")
    expect(doseLine(fish)).toBe("Every day")
  })
  it("keeps the doses a client already has when a plan is added", () => {
    expect(addStack([{ ...creatine, dose: "3 g" }], [creatine, fish])).toEqual([{ ...creatine, dose: "3 g" }, fish])
    expect(addNotes(null, "Buy the powder")).toBe("Buy the powder")
    expect(addNotes("Buy the powder", "Buy the powder")).toBe("Buy the powder")
    expect(addNotes("With water", "Buy the powder")).toBe("With water\n\nBuy the powder")
  })
})

describe("a client's supplements", () => {
  let db: TestDb, ws: string, client: string, token: string, otherWs: string
  type Shared = { plan: { name: string } | null; supplements: { items: unknown[]; answer: string | null; answer_note: string | null } | null }
  const one = async <T,>(user: string | null, sql: string, params: unknown[] = []) => (await asUser(db, user, () => db.query<T>(sql, params))).rows[0]
  const shared = async () => (await one<{ p: Shared | null }>(null, "select public.get_shared_nutrition($1, current_date) as p", [token])).p
  const answer = async (a: string | null, note = "") => (await one<{ ok: boolean }>(null, "select public.answer_shared_supplements($1, $2, $3) as ok", [token, a, note])).ok
  const give = (user: string, w: string) => one(user, "insert into public.client_supplements (client_id, workspace_id, items) values ($1, $2, $3)", [client, w, JSON.stringify([creatine])])

  beforeAll(async () => {
    db = await createTestDb()
    await createUser(db, COACH, "Rob Coaching"); await createUser(db, OTHER, "Other PT")
    ws = (await one<{ id: string }>(COACH, "select public.create_workspace('Rob Coaching', 'rob') as id")).id
    otherWs = (await one<{ id: string }>(OTHER, "select public.create_workspace('Other PT', 'other-pt') as id")).id
    const c = await one<{ id: string; nutrition_token: string }>(COACH, "insert into public.clients (workspace_id, name) values ($1, 'Dan Walsh') returning id, nutrition_token", [ws])
    client = c.id; token = c.nutrition_token
  })

  it("open their link even without a nutrition plan", async () => {
    expect(await shared()).toBeNull()
    await expect(answer("most")).rejects.toThrow(/not found/)
    await expect(give(OTHER, otherWs)).rejects.toThrow()
    await expect(give(OTHER, ws)).rejects.toThrow()
    await give(COACH, ws)
    expect(await shared()).toMatchObject({ plan: null, supplements: { items: [creatine], answer: null } })
  })

  it("take one answer, and only flag a note the coach hasn't seen", async () => {
    expect(await answer("most")).toBe(false)
    expect(await answer("some", "Magnesium upsets my stomach")).toBe(true)
    expect(await answer("rarely", " Magnesium upsets my stomach ")).toBe(false)
    expect((await shared())?.supplements).toMatchObject({ answer: "rarely", answer_note: "Magnesium upsets my stomach" })
    await expect(answer("never")).rejects.toThrow()
    await expect(answer(null)).rejects.toThrow()
  })

  it("can't be read by anyone else", async () => {
    for (const t of ["client_supplements", "supplement_stacks", "own_supplements"]) {
      expect((await asUser(db, OTHER, () => db.query(`select 1 from public.${t}`))).rows).toEqual([])
      await expect(asUser(db, null, () => db.query(`select 1 from public.${t}`)).then((r) => r.rows.length)).resolves.toBe(0)
    }
  })

  it("stop when the list is empty or the client is archived", async () => {
    await one(COACH, "update public.client_supplements set items = '[]'")
    expect(await shared()).toBeNull()
    await one(COACH, "update public.client_supplements set items = $1", [JSON.stringify([creatine])])
    await one(COACH, "update public.clients set status = 'archived'")
    expect(await shared()).toBeNull()
    await expect(answer("most")).rejects.toThrow(/not found/)
  })
})
