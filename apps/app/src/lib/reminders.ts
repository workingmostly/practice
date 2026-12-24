import type { ContactDetails } from "@/lib/clients"
import { formatDay } from "@/lib/format"
import { formatAmount, payLink } from "@/lib/pay"

/** A nudge about an unpaid request: the message, written for the coach to change and send themselves. */
export type Reminder = { invoiceId: string; client: ContactDetails & { name: string }; subject: string; text: string; last: string | null }

type Owed = {
  id: string; description: string; amount_pence: number; currency: string; status: string; url: string | null
  ways: string[]; pay_token: string; due_on: string | null; transfer_sent_at: string | null
  /** Missing until the reminders migration has run. */
  reminded_at?: string | null
}

const dayIn = (at: Date, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at)

/** "Reminded today", "Reminded yesterday", "Reminded 5 days ago". */
export function remindedLabel(at: string, timeZone: string, now = new Date()) {
  const days = Math.round((Date.parse(dayIn(now, timeZone)) - Date.parse(dayIn(new Date(at), timeZone))) / 86_400_000)
  return days <= 0 ? "Reminded today" : days === 1 ? "Reminded yesterday" : `Reminded ${days} days ago`
}

/** The page the client pays on, or for a renewal that failed, the one Stripe made. */
export const owedLink = (i: Pick<Owed, "ways" | "pay_token" | "url">, siteUrl: string) => (i.ways.length ? payLink(siteUrl, i.pay_token) : i.url)

/** The reminder for a request, or null when it isn't owed or has nobody to send it to. */
export function toReminder(i: Owed, client: (ContactDetails & { name: string }) | null, opts: { timeZone: string; siteUrl: string; now?: Date }): Reminder | null {
  if (!client || !["open", "failed"].includes(i.status)) return null
  const now = opts.now ?? new Date()
  const what = `${formatAmount(i.amount_pence, i.currency)} for ${i.description}`
  const link = owedLink(i, opts.siteUrl)
  const today = dayIn(now, opts.timeZone)
  const line = i.transfer_sent_at ? `I can't see your transfer of ${what} in my account yet. Could you check it went through?`
    : i.status === "failed" ? `your payment of ${what} didn't go through.${link ? ` You can try again here: ${link}` : ""}`
    : `just a quick reminder that ${what} ${!i.due_on ? "is still to pay" : i.due_on === today ? "is due today" : `${i.due_on < today ? "was" : "is"} due on ${formatDay(i.due_on)}`}.${link ? ` You can pay here: ${link}` : ""}`
  return {
    invoiceId: i.id,
    client: { name: client.name, email: client.email, phone: client.phone, preferred_contact: client.preferred_contact, contact_handle: client.contact_handle },
    subject: `Reminder: ${i.description}`,
    text: `Hi ${client.name.split(" ")[0]}, ${line}`,
    last: i.reminded_at ? remindedLabel(i.reminded_at, opts.timeZone, now) : null,
  }
}
