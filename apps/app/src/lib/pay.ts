import type { Interval } from "@/lib/subscriptions"
import type { BankDetails } from "@/lib/banks"
import type { ProfileTheme } from "@/lib/profile-theme"

export type Way = "card" | "bank"

/** What a payment page shows, from get_payment_request(). */
export type PaymentRequest = {
  practice: { name: string; logo_url: string | null }
  theme: ProfileTheme
  /** From the coach, to every client who pays. */
  note: string | null
  description: string; amount_pence: number; currency: string
  status: "open" | "failed" | "paid" | "void"
  due_on: string | null; interval: Interval | null
  card: boolean; bank: BankDetails | null
  reference: string | null; transfer_sent: boolean
}

/** The coach's side of a payment page, for previews of it. */
export type PayPractice = Pick<PaymentRequest, "practice" | "theme" | "note">

export const MAX_PAYMENT_NOTE = 300

/** Payment pages are shared at ourpractice.co/pay/…; the website passes them on to the app. */
export const payOrigin = (siteUrl: string) => siteUrl.replace("://app.", "://").replace(/\/$/, "")
export const payLink = (siteUrl: string, token: string) => `${payOrigin(siteUrl)}/pay/${token}`

/** Where the page can be open, for Apple Pay: Stripe needs each one registered. None on localhost. */
export function payDomains(siteUrl: string) {
  if (!siteUrl.startsWith("https://")) return []
  const root = new URL(payOrigin(siteUrl)).hostname
  return [...new Set([root, `www.${root}`, new URL(siteUrl).hostname])]
}

/** "£450.00": always with pence, as on a till. */
export const formatAmount = (pence: number, currency: string) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(pence / 100)

export const wayLabel = (ways: string[]) =>
  ways.length === 2 ? "Card or bank transfer" : ways[0] === "card" ? "Card" : ways[0] === "bank" ? "Bank transfer" : null

export const payMessage = (firstName: string | null, description: string, link: string) =>
  `Hi${firstName ? ` ${firstName}` : ""}, here's the link to pay for ${description}: ${link}`
