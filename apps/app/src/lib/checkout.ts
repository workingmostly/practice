import "server-only"
import { env } from "@/lib/env"
import { tell } from "@/lib/notify"
import { paymentNotice } from "@/lib/payment-notices"
import { payDomains, payLink } from "@/lib/pay"
import { stripe, stripeConfigured } from "@/lib/stripe"
import { createServiceClient } from "@/lib/supabase/server"

type Admin = ReturnType<typeof createServiceClient>
export type CheckoutSession = {
  id: string; status: "open" | "complete" | "expired"; payment_status: "paid" | "unpaid" | "no_payment_required"
  client_secret?: string | null; amount_total: number | null; subscription?: string | { id: string } | null
  metadata?: Record<string, string>
}
export type CardStart =
  | { state: "ready"; clientSecret: string; account?: string; publishableKey: string; needsEmail: boolean }
  | { state: "paid" | "processing" | "closed" }
  | { state: "error"; error: string }

/** Card payments need the publishable key (for the form), the secret key, and the database's secret key. */
export const cardConfigured = () => stripeConfigured() && Boolean(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) && Boolean(env.supabaseSecretKey)

/** Records what Stripe says about a finished session. Only ever called with a session fetched from, or signed by, Stripe. */
export async function settle(admin: Admin, invoice: { id: string; subscription_id: string | null }, session: Pick<CheckoutSession, "status" | "payment_status" | "subscription">) {
  if (session.payment_status === "unpaid") return session.status === "complete" ? "processing" as const : null
  const { data: changed } = await admin.from("invoices").update({ status: "paid", paid_at: new Date().toISOString() }).eq("id", invoice.id).neq("status", "paid").select("id")
  if (changed?.length) tell((db) => paymentNotice(db, invoice.id, "paid"))
  const sub = typeof session.subscription === "string" ? session.subscription : session.subscription?.id
  if (invoice.subscription_id && sub) {
    await admin.from("subscriptions").update({ stripe_subscription_id: sub, status: "active" }).eq("id", invoice.subscription_id).eq("status", "pending")
  }
  return "paid" as const
}

/**
 * The Stripe Checkout Session behind a payment page's card form, on the coach's own account. There's one
 * per request, reused until it expires, so the same request can't be paid by card twice.
 */
export async function startCard(token: string): Promise<CardStart> {
  if (!cardConfigured()) return { state: "error", error: "Card payments aren't available right now." }
  const admin = createServiceClient()
  const { data: inv } = await admin.from("invoices")
    .select("id, workspace_id, description, amount_pence, currency, status, ways, subscription_id, checkout_session_id, clients(email), subscriptions(billing_interval)")
    .eq("pay_token", token).maybeSingle()
  if (!inv || !inv.ways.includes("card")) return { state: "closed" }
  if (inv.status === "paid") return { state: "paid" }
  if (inv.status !== "open" && inv.status !== "failed") return { state: "closed" }
  const { data: acct } = await admin.from("stripe_accounts").select("account_id, charges_enabled").eq("workspace_id", inv.workspace_id).maybeSingle()
  if (!acct?.charges_enabled) return { state: "error", error: "Card payments aren't available right now." }

  const email = (inv.clients as { email: string | null } | null)?.email || null
  const ready = (s: CheckoutSession): CardStart => s.client_secret
    ? { state: "ready", clientSecret: s.client_secret, account: acct.account_id, publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!, needsEmail: !email }
    : { state: "error", error: "The card form couldn't load. Please try again." }

  try {
    if (inv.checkout_session_id) {
      const old = await stripe<CheckoutSession>("GET", `checkout/sessions/${inv.checkout_session_id}`, {}, acct.account_id)
      // Complete but failed: it was still clearing when they left, and didn't. They can try again.
      if (old.status === "complete" && !(inv.status === "failed" && old.payment_status === "unpaid")) return { state: (await settle(admin, inv, old)) ?? "processing" }
      if (old.status === "open") return ready(old)
    }
    const interval = (inv.subscriptions as { billing_interval: string } | null)?.billing_interval
    const metadata = { practice_invoice_id: inv.id, practice_workspace_id: inv.workspace_id, practice_subscription_id: inv.subscription_id }
    const session = await stripe<CheckoutSession>("POST", "checkout/sessions", {
      ui_mode: "elements",
      // Cards, which includes Apple Pay and Google Pay. Left out, Stripe adds whatever else the account has
      // on (Klarna, Amazon Pay, WeChat Pay), some with higher fees, under a tab that says Card.
      allowed_payment_method_types: ["card"],
      mode: interval ? "subscription" : "payment",
      return_url: payLink(env.siteUrl, token),
      customer_email: email,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: inv.currency.toLowerCase(), unit_amount: inv.amount_pence, product_data: { name: inv.description },
          recurring: !interval ? undefined : interval === "four_weeks" ? { interval: "week", interval_count: 4 } : { interval },
        },
      }],
      metadata,
      ...(interval ? { subscription_data: { metadata } } : { payment_intent_data: { metadata, description: inv.description } }),
      // Two people opening the page at once get the same session, not one each.
    }, acct.account_id, `pay-${inv.id}-${inv.checkout_session_id ?? "first"}`)
    await admin.from("invoices").update({ checkout_session_id: session.id }).eq("id", inv.id)
    return ready(session)
  } catch (e) {
    console.error("startCard", e instanceof Error ? e.message : e)
    return { state: "error", error: "The card form couldn't load. Please try again." }
  }
}

/** After a request is paid another way, or voided: its card form stops working. */
export async function closeCard(accountId: string, sessionId: string) {
  // Fails if it's already finished or expired, which is fine.
  await stripe("POST", `checkout/sessions/${sessionId}/expire`, {}, accountId).catch(() => {})
}

/** Apple Pay only shows on domains registered with the account taking the payment. */
export async function registerPayDomains(accountId: string) {
  await Promise.all(payDomains(env.siteUrl).map((domain_name) => stripe("POST", "payment_method_domains", { domain_name }, accountId)
    .catch((e) => console.error("Apple Pay domain", domain_name, e instanceof Error ? e.message : e))))
}
