import { beforeAll, describe, expect, it } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"
import { newcomerUpdate, slackMessage, summaryUpdate, type Summary } from "@/lib/team-updates"

const US = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const ROB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const AMY = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
let db: TestDb

beforeAll(async () => {
  db = await createTestDb()
  for (const [id, name] of [[US, "Will"], [ROB, "Rob"], [AMY, "Amy"]]) await createUser(db, id, name)
  await db.query(`insert into public.platform_admins (user_id) values ($1) on conflict do nothing`, [US])
})

describe("the days coaches use Practice", () => {
  const ago = (n: number) => `(now() at time zone 'Europe/London')::date - ${n}`
  it("count each coach once, up to yesterday, and leave us out", async () => {
    await db.exec(`insert into public.daily_activity (user_id, day) values
      ('${ROB}', ${ago(0)}), ('${ROB}', ${ago(1)}), ('${ROB}', ${ago(3)}), ('${US}', ${ago(1)}), ('${AMY}', ${ago(7)}), ('${AMY}', ${ago(30)}), ('${AMY}', ${ago(31)})`)
    const s = (await db.query<{ s: Summary }>(`select public.team_summary() s`)).rows[0].s
    expect(s).toMatchObject({ active_day: 1, active_week: 2, active_month: 2, set_up: 0, waiting: 0 })
  })
  it("can't be seen or changed by anyone signed in", async () => {
    for (const sql of ["select * from public.daily_activity", `insert into public.daily_activity (user_id) values ('${ROB}')`, "select public.team_summary()"])
      await expect(asUser(db, ROB, () => db.query(sql)), sql).rejects.toThrow(/permission denied/)
  })
  it("remember what we've been told without a practice", async () => {
    const add = () => db.query(`insert into public.notifications_sent (key) values ('team:in:x')`)
    await add()
    await expect(add()).rejects.toThrow(/duplicate/)
  })
})

describe("what we're told", () => {
  const rob = { name: "Rob Smith", email: "rob@example.com" }
  it("says how they got here", () => {
    expect(newcomerUpdate({ ...rob, access: false, invited: false }).title).toBe("Rob Smith joined the waitlist")
    expect(newcomerUpdate({ ...rob, access: true, invited: true }).title).toBe("Rob Smith accepted your invite")
    expect(newcomerUpdate({ ...rob, name: null, access: true, invited: false }).title).toBe("rob@example.com is in, and setting up their practice")
  })
  it("can't mention the whole channel through someone's name", () => {
    const m = slackMessage(newcomerUpdate({ ...rob, name: "<!channel> & co", access: false, invited: false }), "https://app.example.com")
    expect(m.text).toBe("&lt;!channel&gt; &amp; co joined the waitlist\nrob@example.com")
    expect(m.blocks.every((b) => !JSON.stringify(b).includes("mrkdwn"))).toBe(true)
  })
  it("sums up the day", () => {
    const u = summaryUpdate({ day: "2026-12-24", active_day: 1, active_week: 3, active_month: 5, joined: 2, set_up: 1, waiting: 4, practices: 6 })
    expect(u.title).toBe("1 coach used Practice yesterday")
    expect(u.body).toContain("Thursday 24 December")
  })
})
