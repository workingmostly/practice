import { expect, it } from "vitest"
import { remindedLabel, toReminder } from "./reminders"

const client = { name: "Becky Holmes", email: "b@example.com", phone: null, preferred_contact: "email", contact_handle: null }
const base = { id: "i", description: "10 PT sessions", amount_pence: 45000, currency: "GBP", status: "open", url: null, ways: ["card"], pay_token: "abc", due_on: null, transfer_sent_at: null, reminded_at: null }
const opts = { timeZone: "Europe/London", siteUrl: "https://app.ourpractice.co", now: new Date("2026-12-24T10:00:00Z") }
const text = (i: object) => toReminder({ ...base, ...i }, client, opts)?.text

it("says what's owed, when it's due and where to pay", () => {
  expect(text({})).toBe("Hi Becky, just a quick reminder that £450.00 for 10 PT sessions is still to pay. You can pay here: https://ourpractice.co/pay/abc")
  expect(text({ due_on: "2026-12-21" })).toContain("was due on Mon 21 Dec.")
  expect(text({ due_on: "2026-12-24" })).toContain("is due today.")
  expect(text({ due_on: "2026-12-28" })).toContain("is due on Mon 28 Dec.")
  expect(text({ ways: [] })).toBe("Hi Becky, just a quick reminder that £450.00 for 10 PT sessions is still to pay.")
})

it("fits a failed payment and a transfer that hasn't arrived", () => {
  expect(text({ status: "failed", ways: [], url: "https://stripe/x" })).toBe("Hi Becky, your payment of £450.00 for 10 PT sessions didn't go through. You can try again here: https://stripe/x")
  expect(text({ transfer_sent_at: "2026-12-20T10:00:00Z" })).toBe("Hi Becky, I can't see your transfer of £450.00 for 10 PT sessions in my account yet. Could you check it went through?")
})

it("is only for what's owed, by someone", () => {
  for (const status of ["paid", "void", "draft"]) expect(text({ status })).toBeUndefined()
  expect(toReminder(base, null, opts)).toBeNull()
})

it("counts days in the coach's timezone", () => {
  const label = (at: string) => remindedLabel(at, "Europe/London", opts.now)
  expect([label("2026-12-24T00:30:00Z"), label("2026-12-23T23:30:00Z"), label("2026-12-19T09:00:00Z")]).toEqual(["Reminded today", "Reminded yesterday", "Reminded 5 days ago"])
})
