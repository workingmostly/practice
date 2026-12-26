import "server-only"
import { createPrivateKey, sign } from "node:crypto"
import { connect } from "node:http2"

/** Notifications to the iPhone app, sent through Apple. The key is from Apple Developer → Certificates, Identifiers & Profiles → Keys. */

const TOPIC = "co.ourpractice.app"
/** The key's lines, however they were pasted. */
const key = () => process.env.APNS_PRIVATE_KEY?.replace(/\\n/g, "\n")
export const phonesConfigured = () => Boolean(process.env.APNS_KEY_ID && process.env.APNS_TEAM_ID && key())

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url")
let pass: { token: string; at: number } | null = null
/** Says who's sending. Apple wants each one used for between 20 minutes and an hour. */
function bearer() {
  if (pass && Date.now() - pass.at < 45 * 60_000) return pass.token
  const at = Date.now()
  const said = `${b64({ alg: "ES256", kid: process.env.APNS_KEY_ID })}.${b64({ iss: process.env.APNS_TEAM_ID, iat: Math.floor(at / 1000) })}`
  const signed = sign("sha256", Buffer.from(said), { key: createPrivateKey(key()!), dsaEncoding: "ieee-p1363" }).toString("base64url")
  pass = { token: `${said}.${signed}`, at }
  return pass.token
}

export type Phone = { token: string; sandbox: boolean }
/** Something to show, or `null` to have the app quietly fetch what's new. */
export type PhonePush = { title: string; body: string; kind: string; badge: number; open: string } | null

export function phonePayload(push: PhonePush) {
  if (!push) return { aps: { "content-available": 1 } }
  const { title, body, kind, badge, open } = push
  // It fetches what's new as well, so what it's about is on the phone by the time it's opened.
  return { aps: { alert: { title, body }, sound: "default", badge, "thread-id": kind, "content-available": 1 }, open }
}

/** Sends to these phones. Returns the ones that have gone: deleted the app, or turned it off. */
export async function sendToPhones(phones: Phone[], push: PhonePush): Promise<string[]> {
  if (!phonesConfigured() || !phones.length) return []
  const body = JSON.stringify(phonePayload(push))
  const gone = await Promise.all([true, false].map((sandbox) => sendVia(sandbox, phones.filter((p) => p.sandbox === sandbox).map((p) => p.token), body, push === null)))
  return gone.flat()
}

async function sendVia(sandbox: boolean, tokens: string[], body: string, quiet: boolean): Promise<string[]> {
  if (!tokens.length) return []
  const session = connect(`https://api.${sandbox ? "sandbox." : ""}push.apple.com`)
  // Each request hears about a broken connection too. Without this, Node would stop the whole server.
  session.on("error", () => {})
  try {
    const answers = await Promise.all(tokens.map((token) => new Promise<{ token: string; status: number; reason: string }>((resolve) => {
      const done = (status: number, reason: string) => resolve({ token, status, reason })
      const req = session.request({
        ":method": "POST", ":path": `/3/device/${token}`, authorization: `bearer ${bearer()}`, "apns-topic": TOPIC,
        "apns-push-type": quiet ? "background" : "alert", "apns-priority": quiet ? "5" : "10",
        "apns-expiration": String(Math.floor(Date.now() / 1000) + 86_400),
      })
      let status = 0, text = ""
      req.setEncoding("utf8")
      req.setTimeout(10_000, () => { req.close(); done(0, "timeout") })
      req.on("response", (h) => { status = Number(h[":status"]) })
      req.on("data", (d) => { text += d })
      req.on("end", () => { let reason = ""; try { reason = JSON.parse(text).reason } catch {} done(status, reason) })
      req.on("error", (e) => done(0, e.message))
      req.end(body)
    })))
    for (const a of answers) if (a.status !== 200 && !isGone(a)) console.error("apns", a.status, a.reason)
    return answers.filter(isGone).map((a) => a.token)
  } finally { session.close() }
}
export const isGone = ({ status, reason }: { status: number; reason: string }) => status === 410 || (status === 400 && reason === "BadDeviceToken")
