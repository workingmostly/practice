import { generateKeyPairSync, verify } from "node:crypto"
import { EventEmitter } from "node:events"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

vi.mock("server-only", () => ({}))
type Sent = { host: string; headers: Record<string, string>; body: string }
const sent = vi.hoisted(() => [] as Sent[])
const answers = vi.hoisted(() => ({}) as Record<string, [number, string]>)
/** Apple, as far as a request goes. */
vi.mock("node:http2", () => ({
  connect: (host: string) => Object.assign(new EventEmitter(), {
    close() {},
    request(headers: Record<string, string>) {
      return Object.assign(new EventEmitter(), {
        setEncoding() {}, setTimeout() {}, close() {},
        end(this: EventEmitter, body: string) {
          sent.push({ host, headers, body })
          const [status, reason] = answers[headers[":path"].split("/").pop()!] ?? [200, ""]
          queueMicrotask(() => { this.emit("response", { ":status": status }); if (reason) this.emit("data", JSON.stringify({ reason })); this.emit("end") })
        },
      })
    },
  }),
}))

import { phonePayload, phonesConfigured, sendToPhones } from "@/lib/apns"

const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" })
const A = "a".repeat(64), B = "b".repeat(64), C = "c".repeat(64)
const push = { title: "New enquiry from Priya", body: "See what they’re looking for and reply.", kind: "enquiry", badge: 2, open: "inbox/1" }

beforeEach(() => {
  sent.length = 0
  for (const k of Object.keys(answers)) delete answers[k]
  vi.stubEnv("APNS_KEY_ID", "KEY1234567"); vi.stubEnv("APNS_TEAM_ID", "TEAM123456")
  // As it ends up when it's pasted on one line.
  vi.stubEnv("APNS_PRIVATE_KEY", privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n"))
})

describe("notifications to the iPhone app", () => {
  it("send nothing until there's a key", async () => {
    vi.stubEnv("APNS_PRIVATE_KEY", "")
    expect(phonesConfigured()).toBe(false)
    expect(await sendToPhones([{ token: A, sandbox: false }], push)).toEqual([])
    expect(sent).toHaveLength(0)
  })

  it("are signed the way Apple checks", async () => {
    await sendToPhones([{ token: A, sandbox: false }], push)
    const [head, body, mark] = sent[0].headers.authorization.replace("bearer ", "").split(".")
    expect(JSON.parse(Buffer.from(head, "base64url").toString())).toEqual({ alg: "ES256", kid: "KEY1234567" })
    expect(JSON.parse(Buffer.from(body, "base64url").toString()).iss).toBe("TEAM123456")
    expect(verify("sha256", Buffer.from(`${head}.${body}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(mark, "base64url"))).toBe(true)
  })

  it("go through the service each phone's token is from, and forget phones that have gone", async () => {
    answers[B] = [410, "Unregistered"]; answers[C] = [429, "TooManyRequests"]
    expect(await sendToPhones([{ token: A, sandbox: true }, { token: B, sandbox: false }, { token: C, sandbox: false }], push)).toEqual([B])
    expect(sent.map((s) => [s.host, s.headers[":path"].at(-1)])).toEqual([["https://api.sandbox.push.apple.com", "a"], ["https://api.push.apple.com", "b"], ["https://api.push.apple.com", "c"]])
    expect(sent[0].headers).toMatchObject({ "apns-topic": "co.ourpractice.app", "apns-push-type": "alert", "apns-priority": "10" })
  })

  it("say what happened and what to open, or nothing at all when it's only to fetch what's new", async () => {
    expect(phonePayload(push)).toEqual({ aps: { alert: { title: push.title, body: push.body }, sound: "default", badge: 2, "thread-id": "enquiry", "content-available": 1 }, open: "inbox/1" })
    await sendToPhones([{ token: A, sandbox: false }], null)
    expect(JSON.parse(sent[0].body)).toEqual({ aps: { "content-available": 1 } })
    // Apple refuses a silent one sent at full priority.
    expect(sent[0].headers).toMatchObject({ "apns-push-type": "background", "apns-priority": "5" })
  })
})

describe("the phones they go to", () => {
  const COACH = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
  let db: TestDb
  beforeAll(async () => { db = await createTestDb(); await createUser(db, COACH, "Rob Coach") })

  it("can't be read or changed by anyone signed in", async () => {
    await expect(asUser(db, COACH, () => db.query("select * from public.phone_devices"))).rejects.toThrow(/permission denied/)
    await expect(asUser(db, COACH, () => db.query("insert into public.phone_devices (token, user_id) values ($1, $2)", [A, COACH]))).rejects.toThrow(/permission denied/)
  })
  it("belong to one person, and go with their account", async () => {
    await db.query("insert into public.phone_devices (token, user_id) values ($1, $2)", [A, COACH])
    await expect(db.query("insert into public.phone_devices (token, user_id) values ($1, $2)", [A, COACH])).rejects.toThrow()
    await expect(db.query("insert into public.phone_devices (token, user_id) values ('../x', $1)", [COACH])).rejects.toThrow()
    await db.query("delete from auth.users where id = $1", [COACH])
    expect((await db.query("select * from public.phone_devices")).rows).toHaveLength(0)
  })
})
