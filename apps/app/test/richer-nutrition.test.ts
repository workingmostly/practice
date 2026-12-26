import { beforeAll, describe, expect, it, vi } from "vitest"
import { foodAmount, searchFoods } from "@/lib/foods"
import { GUIDES, guideId } from "@/lib/guides"
import { averageOf, standing, sumOf, targetText, ukAmount } from "@/lib/nutrients"
import { DIET_TEMPLATES } from "@/lib/nutrition-templates"
import { draftExtras, draftForm, toDraft } from "@/lib/plan-draft"
import { Extras, extrasText, hasExtras, toExtras, trimExtras } from "@/lib/plan-extras"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

vi.mock("server-only", () => ({}))

describe("food search", () => {
  it("puts the everyday food first", () => {
    const first = (q: string) => searchFoods(q)[0]?.name
    for (const [q, is] of [
      ["egg", /^Eggs, boiled/], ["chicken breast", /^Chicken, breast, grilled/], ["chickpeas", /^Chickpeas/], ["hummus", /^Houmous/], ["strawberries", /^Strawberries, raw/],
      ["tomato", /^Tomatoes, raw/], ["lentils", /^Lentils/], ["butter", /^Butter/], ["tea", /^Tea.*milk/], ["olive oil", /^Oil, olive/], ["weetabix", /Weetabix/], ["wholemeal bread", /^Bread, wholemeal/],
    ] as const) expect(first(q), q).toMatch(is)
    expect(searchFoods("rice")[0].portions[0].label).toBe("Small helping")
    expect(searchFoods("zzzz")).toEqual([])
    expect(searchFoods("e")).toEqual([])
  })
  it("works out an amount, and says when nobody knows", () => {
    const oil = foodAmount("17-038", 10)!
    expect(oil.calories).toBe(90)
    expect(oil.nutrients.fibre).toBe(0)
    expect(Object.values(foodAmount("14-386", 100)!.nutrients).every((v) => v === null || Number.isFinite(v))).toBe(true)
    expect(foodAmount("nope", 100)).toBeNull()
  })
})

describe("nutrients", () => {
  it("add up without treating unknown as none", () => {
    const foods = [{ name: "A", nutrients: { iron: 4 } }, { name: "B", nutrients: { iron: null } }, { name: "C" }]
    expect(sumOf(foods, "iron")).toEqual({ total: 4, known: 1, of: 3 })
    expect(averageOf([foods, [{ name: "A", nutrients: { iron: 2 } }]], "iron")).toEqual({ average: 3, known: 2, of: 4, top: [{ name: "A", share: 1 }] })
    expect(averageOf([], "iron").average).toBe(0)
  })
  it("compare to a target", () => {
    expect(standing(20, { n: "fibre", min: 30 })).toBe("low")
    expect(standing(7, { n: "salt", max: 6 })).toBe("high")
    expect(standing(25, { n: "fibre", min: 20, max: 30 })).toBe("ok")
    expect(targetText({ n: "iron", min: 14.8 })).toBe("at least 14.8mg")
    expect(ukAmount("saturates", "men")).toBe(30)
    expect(ukAmount("sugars", "men")).toBeNull()
  })
})

describe("plan extras", () => {
  it("keep only what's been added", () => {
    expect(toExtras(undefined)).toEqual({})
    expect(toExtras({ targets: [{ n: "nonsense", min: 1 }] })).toEqual({})
    expect(trimExtras({ targets: [{ n: "iron" }], foods: { more: [], limit: [], avoid: [] }, content: [], detailed: false, hide_numbers: true })).toEqual({})
    expect(trimExtras({ no_diary: true, detailed: true, hide_numbers: true })).toEqual({ no_diary: true })
    expect(hasExtras({})).toBe(false)
    expect(extrasText({ targets: [{ n: "iron", min: 1 }], detailed: true })).toBe("1 more target · Detailed diary")
  })
  it("are right in every template, with guides that exist", () => {
    for (const t of DIET_TEMPLATES) {
      expect(Extras.safeParse(t.extras).success, t.key).toBe(true)
      expect(t.split.protein + t.split.carbs + t.split.fat, t.key).toBe(100)
      for (const id of t.extras!.content ?? []) expect(GUIDES.some((g) => guideId(g.slug) === id), id).toBe(true)
    }
  })
})

const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"

describe("the link for a richer plan", () => {
  let db: TestDb, ws: string, client: string, token: string, plan: string, mine: string, theirs: string
  type Shared = {
    plan: { calories: number | null; extras: Record<string, unknown> }; documents: { id: string }[]; feelings: { meal: string; note: string | null }[]
    entries: { name: string; calories: number | null; nutrients?: object; grams: number }[]; recent: { calories: number | null; nutrients?: object }[]
  }
  const run = async <T,>(who: string | null, sql: string, params: unknown[] = []) => (await asUser(db, who, () => db.query<T>(sql, params))).rows
  const shared = async () => (await run<{ p: Shared }>(null, `select public.get_shared_nutrition($1, current_date) as p`, [token]))[0].p
  const setExtras = (e: object) => run(COACH, `update public.nutrition_plans set extras = $1 where id = $2`, [JSON.stringify(e), plan])
  const note = (meal: string, text: string | null, hunger: string | null = null) => run(null, `select public.note_shared_meal($1, current_date, $2, $3, null, $4)`, [token, meal, hunger, text])
  const log = (calories: number | null) => run(null, `select public.log_shared_food($1, current_date, 'lunch', 'Lentils', $2, 8, 17, 1, '13-658', 120, '{"iron": 2.4}')`, [token, calories])

  beforeAll(async () => {
    db = await createTestDb()
    await createUser(db, COACH, "Rob"); await createUser(db, OTHER, "Other")
    ws = (await run<{ id: string }>(COACH, `select public.create_workspace('Rob', 'rob') as id`))[0].id
    const other = (await run<{ id: string }>(OTHER, `select public.create_workspace('Other', 'other-pt') as id`))[0].id;
    ({ id: client, t: token } = (await run<{ id: string; t: string }>(COACH, `insert into public.clients (workspace_id, name) values ($1, 'Dan Walsh') returning id, nutrition_token as t`, [ws]))[0])
    const item = (who: string, w: string) => run<{ id: string }>(who, `insert into public.content_items (workspace_id, title, url) values ($1, 'Recipes', 'https://example.com') returning id`, [w])
    mine = (await item(COACH, ws))[0].id; theirs = (await item(OTHER, other))[0].id
    plan = (await run<{ id: string }>(COACH, `insert into public.nutrition_plans (workspace_id, name, calories) values ($1, 'Iron', 2000) returning id`, [ws]))[0].id
    await run(COACH, `insert into public.client_nutrition (workspace_id, client_id, nutrition_plan_id) values ($1, $2, $3)`, [ws, client, plan])
  })

  it("has nothing extra until the coach adds it", async () => {
    expect(await shared()).toMatchObject({ plan: { calories: 2000, extras: {} }, documents: [], feelings: [] })
    await expect(note("lunch", "Full")).rejects.toThrow(/not found/)
    await expect(log(null)).rejects.toThrow(/calories missing/)
  })

  it("only opens documents from the coach's own library", async () => {
    await setExtras({ detailed: true, targets: [{ n: "iron", min: 14.8 }], content: [theirs, "guide:more-iron", mine] })
    expect((await shared()).documents.map((d) => d.id)).toEqual([mine])
  })

  it("keeps what's in each food, and how they felt", async () => {
    await log(122)
    await note("lunch", "Bloated", "full")
    await note("lunch", "Bloated after an hour", "full")
    const p = await shared()
    expect(p.entries).toMatchObject([{ name: "Lentils", calories: 122, grams: 120, nutrients: { iron: 2.4 } }])
    expect(p.feelings).toMatchObject([{ meal: "lunch", note: "Bloated after an hour" }])
    await expect(note("brunch", "x")).rejects.toThrow()
    await note("lunch", "  ")
    expect((await shared()).feelings).toEqual([])
  })

  it("never sends the numbers when they're hidden", async () => {
    await setExtras({ detailed: true, hide_numbers: true, targets: [{ n: "iron", min: 14.8 }] })
    const p = await shared()
    expect(p.plan).toMatchObject({ calories: null, extras: { hide_numbers: true } })
    expect(JSON.stringify(p)).not.toMatch(/14\.8|2000|122|"iron"/)
    await log(null)
    expect((await run(COACH, `select calories from public.nutrition_logs order by calories nulls last`))).toEqual([{ calories: 122 }, { calories: null }])
  })

  it("keeps notes private to the practice, and off the link of someone else", async () => {
    await note("dinner", "Tired")
    expect(await run(COACH, `select note from public.nutrition_notes`)).toEqual([{ note: "Tired" }])
    expect(await run(OTHER, `select note from public.nutrition_notes`)).toEqual([])
    await expect(run(OTHER, `insert into public.nutrition_notes (workspace_id, client_id, day, meal) values ($1, $2, current_date, 'lunch')`, [ws, client])).rejects.toThrow()
    await expect(run(COACH, `update public.nutrition_plans set extras = '[]' where id = $1`, [plan])).rejects.toThrow()
  })
})

describe("writing a plan", () => {
  it("saves a template as it was, and leaves out rows nobody filled in", () => {
    for (const t of DIET_TEMPLATES) expect(trimExtras(Extras.parse(draftExtras(toDraft(undefined, t))))).toEqual(trimExtras(t.extras!))
    const d = toDraft()
    expect(trimExtras(draftExtras(d))).toEqual({})
    const typed = { ...d, name: "Iron", targets: [{ n: "iron" as const, min: "14.8", max: "", between: false }, { n: "salt" as const, min: "", max: "", between: false }], meals: { breakfast: [" Porridge ", ""], lunch: [""], dinner: [], snacks: [] }, foods: { more: [{ name: "" }], limit: [], avoid: [] } }
    expect(trimExtras(Extras.parse(JSON.parse(draftForm(typed).get("extras") as string)))).toEqual({ targets: [{ n: "iron", min: 14.8 }], meals: { breakfast: ["Porridge"], lunch: [], dinner: [], snacks: [] } })
  })
})
