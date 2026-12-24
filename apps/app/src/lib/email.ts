import "server-only"

/** Who our emails come from. ourpractice.co has to be verified in Resend. */
const FROM = process.env.CONTACT_FROM || "Practice <hello@ourpractice.co>"
/** Where messages for us go: the website's contact form, and Support and Feedback in the app. */
export const TEAM_EMAIL = process.env.CONTACT_TO || "williamanthonygreen@gmail.com"

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY)

/** Sends an email with Resend. Throws if it couldn't. `key` stops the same one going twice; `fromName` replaces "Practice" as the sender's name. */
export async function sendEmail({ to, subject, text, html, replyTo, key, fromName }: { to: string; subject: string; text: string; html?: string; replyTo?: string; key?: string; fromName?: string }) {
  if (!emailConfigured()) throw new Error("RESEND_API_KEY is not set")
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", ...(key ? { "Idempotency-Key": key.slice(0, 256) } : {}) },
    // One line, so a name can't add headers or break the subject.
    body: JSON.stringify({ from: fromName ? FROM.replace(/^[^<]*(?=<)/, `${fromName} `) : FROM, to: [to], reply_to: replyTo, subject: subject.replace(/[\r\n]+/g, " ").slice(0, 200), text, html }),
  })
  if (!res.ok) throw new Error(`Resend ${res.status} ${(await res.text().catch(() => "")).slice(0, 300)}`)
}
