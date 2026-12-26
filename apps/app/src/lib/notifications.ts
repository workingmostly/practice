import { emailHtml, esc } from "@/lib/email-html"

/**
 * What coaches can be told about, and how. Never health details, answers or messages: these show on lock
 * screens and sit in inboxes, so they say what happened and link to it.
 */
export const KINDS = [
  { value: "enquiry", label: "New enquiries", detail: "Someone fills in your enquiry form" },
  { value: "payment", label: "Payments", detail: "A client pays, a payment fails, or they’ve sent a transfer" },
  { value: "waiver", label: "Waivers", detail: "A client signs, or withdraws their health answers" },
  { value: "workout", label: "Workouts", detail: "A client logs one from their plan link" },
  { value: "supplement", label: "Supplements", detail: "A client leaves a note about theirs" },
] as const
export type Kind = (typeof KINDS)[number]["value"]
export type Way = "email" | "push"
export type Settings = Record<Way, Kind[]>

/** Until they choose: everything on their devices, and all but the everyday ones by email. */
export const DEFAULTS: Settings = { email: ["enquiry", "payment", "waiver"], push: ["enquiry", "payment", "waiver", "workout", "supplement"] }

const isKind = (k: string): k is Kind => KINDS.some((x) => x.value === k)
export const toSettings = (row: { email: string[]; push: string[] } | null | undefined): Settings =>
  row ? { email: row.email.filter(isKind), push: row.push.filter(isKind) } : DEFAULTS

export type Notice = {
  title: string; body: string; /** Where in the app it opens. */ path: string
  /** What it opens in the iPhone app: "payments/…", as in /api/phone. */ phone?: string
}

/** A notice as an email: what happened, and one button. */
export function noticeEmail({ title, body, path }: Notice, siteUrl: string) {
  const url = `${siteUrl}${path}`, settings = `${siteUrl}/settings?tab=notifications`
  return {
    subject: title,
    text: `${body}\n\nOpen in Practice: ${url}\n\nChoose what we email you: ${settings}`,
    html: emailHtml({
      siteUrl, title, body, url, button: "Open in Practice",
      footer: `You’re getting this because you have a Practice account.<br><a href="${esc(settings)}" style="color:#6f6b65">Choose what we email you</a>`,
    }),
  }
}

/** The push services browsers use. We only ever send to these, whatever address a browser gives us. */
// jmt17 is the same Google service, for Chromium browsers that aren't Chrome itself, such as Aside.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^jmt17\.google\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*notify\.windows\.com$/]
export function isPushAddress(endpoint: string) {
  try {
    const u = new URL(endpoint)
    return u.protocol === "https:" && !u.port && !u.username && PUSH_HOSTS.some((h) => h.test(u.hostname))
  } catch { return false }
}
