import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/supabase/types"

export const INTERVALS = ["week", "four_weeks", "month"] as const
export type Interval = (typeof INTERVALS)[number]
export type SubscriptionStatus = "pending" | "active" | "paused" | "past_due" | "cancelled"

export const INTERVAL_NOUN: Record<Interval, string> = { week: "week", four_weeks: "4 weeks", month: "month" }
export const INTERVAL_EVERY: Record<Interval, string> = { week: "Every week", four_weeks: "Every 4 weeks", month: "Every month" }

/** A date (yyyy-mm-dd) one period on. A month keeps the day, or the month's last day (31 Jan, 28 Feb). */
export function addInterval(date: string, interval: Interval): string {
  const [y, m, d] = date.split("-").map(Number)
  if (interval !== "month") {
    const t = new Date(Date.UTC(y, m - 1, d + (interval === "week" ? 7 : 28)))
    return t.toISOString().slice(0, 10)
  }
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10)
}

/** What a subscription brings in a month, on average, for the totals. */
export function monthlyPence(amount: number, interval: Interval) {
  return Math.round(interval === "month" ? amount : interval === "four_weeks" ? (amount * 13) / 12 : (amount * 52) / 12)
}

/** Practice's status for a Stripe subscription. */
export function fromStripeStatus(status: string, paused: boolean): SubscriptionStatus {
  if (status === "canceled" || status === "incomplete_expired") return "cancelled"
  if (paused || status === "paused") return "paused"
  if (status === "past_due" || status === "unpaid") return "past_due"
  if (status === "incomplete") return "pending"
  return "active"
}

/**
 * A short reference for a bank transfer, so the coach can match the payment in their statement:
 * the client's surname (or PAY) and four characters. Within UK Faster Payments' 18 characters.
 */
export function transferReference(clientName: string | null) {
  const word = (clientName?.trim().split(/\s+/).at(-1) ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) || "PAY"
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // no 0/O or 1/I to misread
  const tail = Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => alphabet[n % alphabet.length]).join("")
  return `${word}-${tail}`
}

/** Today in a time zone, as yyyy-mm-dd. */
export function todayIn(timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())
}

/**
 * Issues the payment requests that have come due for bank transfer and manual subscriptions, and
 * moves each one's next date on. Safe to run any number of times: there's one request per
 * subscription per due date, on the practice's own date. Catches up at most a few missed periods.
 * Run daily by the cron job, and when someone opens Billing.
 */
export async function issueDuePayments(db: SupabaseClient<Database>, opts: { workspaceId?: string } = {}) {
  // Due by the furthest-ahead time zone's date; then each by its own practice's date.
  let q = db.from("subscriptions")
    .select("id, workspace_id, client_id, service_id, description, amount_pence, currency, billing_interval, method, next_due_on, clients(name), workspaces(timezone)")
    .eq("status", "active").neq("method", "stripe").lte("next_due_on", todayIn("Pacific/Kiritimati"))
  if (opts.workspaceId) q = q.eq("workspace_id", opts.workspaceId)
  const { data: due } = await q
  let issued = 0
  for (const s of due ?? []) {
    const today = todayIn((s.workspaces as { timezone: string | null } | null)?.timezone || "Europe/London")
    let next = s.next_due_on!
    if (next > today) continue
    for (let i = 0; i < 3 && next <= today; i++) {
      const { error } = await db.from("invoices").insert({
        workspace_id: s.workspace_id, client_id: s.client_id, service_id: s.service_id, subscription_id: s.id,
        description: s.description, amount_pence: s.amount_pence, currency: s.currency, due_on: next, status: "open",
        kind: s.method === "bank" ? "bank_transfer" : "manual",
        ways: s.method === "bank" ? ["bank"] : [],
        reference: s.method === "bank" ? transferReference((s.clients as { name: string } | null)?.name ?? null) : null,
      })
      // 23505: already issued for this date (another run got there first). Anything else: try tomorrow.
      if (error && error.code !== "23505") break
      if (!error) issued++
      next = addInterval(next, s.billing_interval as Interval)
    }
    // Further behind than that: skip ahead rather than pile up old requests.
    while (next <= today) next = addInterval(next, s.billing_interval as Interval)
    await db.from("subscriptions").update({ next_due_on: next }).eq("id", s.id)
  }
  return issued
}
