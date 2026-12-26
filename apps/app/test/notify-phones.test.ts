import { beforeEach, expect, it, vi } from "vitest"
import type { PhonePush } from "@/lib/apns"

vi.mock("server-only", () => ({}))
const work = vi.hoisted(() => [] as Promise<unknown>[])
vi.mock("next/server", () => ({ after: (fn: () => Promise<unknown>) => { work.push(fn()) } }))
const pushed = vi.hoisted(() => [] as { tokens: string[]; push: PhonePush }[])
vi.mock("@/lib/apns", () => ({
  phonesConfigured: () => true,
  sendToPhones: async (phones: { token: string }[], push: PhonePush) => { pushed.push({ tokens: phones.map((p) => p.token), push }); return phones.map((p) => p.token).filter((t) => t === "gone") },
}))
vi.mock("@/lib/env", () => ({ env: { supabaseSecretKey: "x", siteUrl: "https://app.example.com" } }))

/** Tables as lists. Filters it doesn't need are let through. */
const tables = vi.hoisted(() => ({}) as Record<string, Record<string, unknown>[]>)
vi.mock("@/lib/supabase/server", () => ({
  createServiceClient: () => ({
    from: (name: string) => {
      let rows = tables[name] ?? [], drop = false
      const q: Record<string, unknown> = {
        select: () => q, is: () => q, gt: () => q, gte: () => q, lt: () => q, order: () => q, limit: () => q, insert: () => q, upsert: () => q,
        delete: () => { drop = true; return q },
        eq: (k: string, v: unknown) => { rows = rows.filter((r) => r[k] === v || !(k in r)); return q },
        in: (k: string, v: unknown[]) => { rows = rows.filter((r) => v.includes(r[k])); return q },
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
        then: (ok: (v: unknown) => unknown) => {
          if (drop) tables[name] = (tables[name] ?? []).filter((r) => !rows.includes(r))
          return Promise.resolve({ data: rows, count: rows.length, error: null }).then(ok)
        },
      }
      return q
    },
  }),
}))

import { refreshPhones, tell } from "@/lib/notify"
import { withPhoneToken } from "@/lib/phone-token"

const enquiry = { wsId: "w", kind: "enquiry" as const, key: "enquiry:1", title: "New enquiry from Priya", body: "See what they’re looking for and reply.", path: "/inbox", phone: "inbox/1" }
const settle = async () => { while (work.length) await work.shift() }

beforeEach(() => {
  pushed.length = 0
  Object.assign(tables, {
    workspace_members: [{ user_id: "coach", role: "owner", workspace_id: "w" }],
    notification_settings: [{ user_id: "coach", email: [], push: ["enquiry"] }],
    phone_devices: [{ token: "mine", user_id: "coach", sandbox: false }, { token: "gone", user_id: "coach", sandbox: false }, { token: "theirs", user_id: "other", sandbox: false }],
    inbox_items: [{ id: 1 }, { id: 2 }], notifications_sent: [],
  })
})

it("tells the coach's own iPhones, says what to open, and forgets ones that have gone", async () => {
  tell(async () => enquiry)
  await settle()
  expect(pushed).toEqual([{ tokens: ["mine", "gone"], push: { title: enquiry.title, body: enquiry.body, kind: "enquiry", open: "inbox/1", badge: 2 } }])
  expect(tables.phone_devices.map((d) => d.token)).toEqual(["mine", "theirs"])
})

it("shows nothing for a kind they've turned off, but still has the app catch up", async () => {
  tables.notification_settings = [{ user_id: "coach", email: [], push: [] }]
  tell(async () => enquiry)
  await settle()
  expect(pushed.map((p) => p.push)).toEqual([null])
})

it("catches the app up after changes made elsewhere, not ones it made itself", async () => {
  refreshPhones("w")
  await withPhoneToken("t", async () => { refreshPhones("w") })
  await settle()
  expect(pushed).toHaveLength(1)
  await withPhoneToken("t", async () => { refreshPhones("w", true) })
  await settle()
  expect(pushed).toHaveLength(2)
})
