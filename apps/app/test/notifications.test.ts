import { beforeAll, describe, expect, it } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"
import { DEFAULTS, isPushAddress, KINDS, noticeEmail, toSettings } from "@/lib/notifications"
import { approvedEmail, inviteEmail } from "@/lib/invite"

const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
let db: TestDb
const run = <T,>(sql: string, params: unknown[] = [], who: string | null = COACH) => asUser(db, who, () => db.query<T>(sql, params))

beforeAll(async () => {
  db = await createTestDb()
  await createUser(db, COACH, "Rob Coach")
  await createUser(db, OTHER, "Other Coach")
})

describe("notification settings", () => {
  it("are each person's own", async () => {
    await run(`insert into public.notification_settings (email, push) values ('{enquiry}', '{}')`)
    expect((await run(`select * from public.notification_settings`)).rows).toHaveLength(1)
    expect((await run(`select * from public.notification_settings`, [], OTHER)).rows).toHaveLength(0)
    expect((await run(`select * from public.notification_settings`, [], null)).rows).toHaveLength(0)
    await run(`update public.notification_settings set email = '{}'`, [], OTHER)
    expect((await run<{ email: string[] }>(`select email from public.notification_settings`)).rows[0].email).toEqual(["enquiry"])
    await expect(run(`insert into public.notification_settings (user_id, email, push) values ($1, '{}', '{}')`, [COACH], OTHER)).rejects.toThrow()
  })
  it("take every kind the app offers, and nothing else", async () => {
    const all = `{${KINDS.map((k) => k.value).join(",")}}`
    await run(`update public.notification_settings set email = $1, push = $1`, [all])
    await expect(run(`update public.notification_settings set email = '{spam}'`)).rejects.toThrow()
  })
  it("start from the defaults, and an empty choice stays empty", () => {
    expect(toSettings(null)).toEqual(DEFAULTS)
    expect(toSettings({ email: [], push: ["workout", "gone"] })).toEqual({ email: [], push: ["workout"] })
  })
})

describe("devices and what's been sent", () => {
  it("can't be touched by anyone signed in", async () => {
    for (const t of ["push_devices", "notifications_sent"]) {
      await expect(run(`select * from public.${t}`), t).rejects.toThrow(/permission denied/)
      await expect(run(`delete from public.${t}`), t).rejects.toThrow(/permission denied/)
    }
  })
  it("only ever go to a browser's own push service", () => {
    for (const ok of ["https://fcm.googleapis.com/fcm/send/abc", "https://jmt17.google.com/fcm/send/abc", "https://web.push.apple.com/abc", "https://updates.push.services.mozilla.com/wpush/v2/abc", "https://db5p.notify.windows.com/w/?token=x"]) expect(isPushAddress(ok), ok).toBe(true)
    for (const bad of ["https://example.com/x", "https://mail.google.com/x", "https://jmt17.google.com.evil.com/x", "http://fcm.googleapis.com/x", "https://fcm.googleapis.com.evil.com/x", "https://169.254.169.254/", "https://fcm.googleapis.com:8443/x", "https://fcm.googleapis.com@evil.com/x", "x"]) expect(isPushAddress(bad), bad).toBe(false)
  })
})

describe("emails", () => {
  it("invite people to create an account", () => {
    const m = inviteEmail("https://app.example.com")
    for (const part of [m.text, m.html]) expect(part).toContain("https://app.example.com/login?invited=1")
  })
  it("tell someone on the waitlist that it's their turn", () => {
    const m = approvedEmail("https://app.example.com")
    for (const part of [m.text, m.html]) { expect(part).toContain("https://app.example.com/login"); expect(part).not.toContain("invited=1") }
  })
  it("can't be given code by someone's name", () => {
    const m = noticeEmail({ title: `<img src=x onerror="a">`, body: "A & B", path: "/inbox" }, "https://app.example.com")
    expect(m.html).not.toContain("<img src=x")
    expect(m.html).toContain("https://app.example.com/inbox")
    expect(m.text).toContain("/settings?tab=notifications")
  })
})
