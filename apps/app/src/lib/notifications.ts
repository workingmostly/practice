/**
 * What coaches can be told about, and how. Never health details, answers or messages: these show on lock
 * screens and sit in inboxes, so they say what happened and link to it.
 */
export const KINDS = [
  { value: "enquiry", label: "New enquiries", detail: "Someone fills in your enquiry form" },
  { value: "payment", label: "Payments", detail: "A client pays, a payment fails, or they’ve sent a transfer" },
  { value: "waiver", label: "Waivers", detail: "A client signs, or withdraws their health answers" },
  { value: "workout", label: "Workouts", detail: "A client logs one from their plan link" },
] as const
export type Kind = (typeof KINDS)[number]["value"]
export type Way = "email" | "push"
export type Settings = Record<Way, Kind[]>

/** Until they choose: everything on their devices, and all but the everyday ones by email. */
export const DEFAULTS: Settings = { email: ["enquiry", "payment", "waiver"], push: ["enquiry", "payment", "waiver", "workout"] }

const isKind = (k: string): k is Kind => KINDS.some((x) => x.value === k)
export const toSettings = (row: { email: string[]; push: string[] } | null | undefined): Settings =>
  row ? { email: row.email.filter(isKind), push: row.push.filter(isKind) } : DEFAULTS

export type Notice = { title: string; body: string; /** Where in the app it opens. */ path: string }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** A notice as an email: plain, with one button. */
export function noticeEmail({ title, body, path }: Notice, siteUrl: string) {
  const url = `${siteUrl}${path}`, settings = `${siteUrl}/settings?tab=notifications`
  return {
    subject: title,
    text: `${body}\n\nOpen in Practice: ${url}\n\nChoose what we email you: ${settings}`,
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="color-scheme" content="light dark"><style>@media (prefers-color-scheme: dark) { .button { background: #ece9e3 !important; color: #1a1918 !important } }</style></head><body style="margin:0;padding:32px 20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5">
<div style="max-width:480px;margin:0 auto">
<img src="${siteUrl}/icon-192.png" width="36" height="36" alt="Practice" style="border-radius:9px;display:block">
<h1 style="margin:24px 0 6px;font-size:20px;line-height:1.3">${esc(title)}</h1>
<p style="margin:0 0 24px">${esc(body)}</p>
<a class="button" href="${esc(url)}" style="display:inline-block;background:#1c1b19;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:11px 18px;border-radius:10px">Open in Practice</a>
<p style="margin:36px 0 0;font-size:13px;color:#87827a">You’re getting this because you have a Practice account. <a href="${esc(settings)}" style="color:#87827a">Choose what we email you</a></p>
</div></body></html>`,
  }
}

/** The push services browsers use. We only ever send to these, whatever address a browser gives us. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*notify\.windows\.com$/]
export function isPushAddress(endpoint: string) {
  try {
    const u = new URL(endpoint)
    return u.protocol === "https:" && !u.port && !u.username && PUSH_HOSTS.some((h) => h.test(u.hostname))
  } catch { return false }
}
