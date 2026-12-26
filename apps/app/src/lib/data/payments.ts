import "server-only"
import type { Invoice } from "@/components/billing/billing-view"
import { cardConfigured } from "@/lib/checkout"
import { getScope } from "@/lib/dal"
import { env } from "@/lib/env"
import { formatDay, periodStarts } from "@/lib/format"
import { payLink } from "@/lib/pay"
import { toReminder } from "@/lib/reminders"
import { issueDuePayments } from "@/lib/subscriptions"

/** Every payment request, newest first, with the month's totals and who can be asked for the next one. */
export async function getPayments() {
  const { supabase, wsId, workspace } = await getScope()
  // Bank transfer and manual subscriptions' payments that have come due (the daily job does this too).
  await issueDuePayments(supabase, { workspaceId: wsId })
  const p = periodStarts(new Date(), workspace.timezone)
  const [{ data: invoices }, { data: clients }] = await Promise.all([
    supabase.from("invoices").select("*, clients(id, name, email, phone, preferred_contact, contact_handle)")
      .eq("workspace_id", wsId).order("created_at", { ascending: false }).limit(300),
    supabase.from("clients").select("id, name").eq("workspace_id", wsId).in("status", ["active", "paused", "lead"]).order("name"),
  ])
  const all = invoices ?? []
  return {
    currency: workspace.currency,
    paidThisMonth: all.filter((i) => i.status === "paid" && i.paid_at && new Date(i.paid_at) >= p.month).reduce((t, i) => t + i.amount_pence, 0),
    outstanding: all.filter((i) => ["open", "failed"].includes(i.status)).reduce((t, i) => t + i.amount_pence, 0),
    failed: all.filter((i) => i.status === "failed").length,
    clients: clients ?? [],
    invoices: all.map((i): Invoice => ({
      id: i.id, description: i.description, amount_pence: i.amount_pence, currency: i.currency, status: i.status, kind: i.kind, url: i.url, link: i.ways.length ? payLink(env.siteUrl, i.pay_token) : null, ways: i.ways, transferSent: Boolean(i.transfer_sent_at), reference: i.reference, repeats: Boolean(i.subscription_id),
      created: formatDay(i.created_at, workspace.timezone), due: i.due_on ? formatDay(i.due_on) : null, dueOn: i.due_on,
      client: i.clients as Invoice["client"],
      reminder: toReminder(i, i.clients as Invoice["client"], { timeZone: workspace.timezone, siteUrl: env.siteUrl }),
    })),
  }
}

/** What the practice sells, and the ways it can be paid: what a payment request is made from. */
export async function getWaysToPay() {
  const { supabase, wsId } = await getScope()
  const [{ data: services }, { data: acct }, { data: bank }] = await Promise.all([
    supabase.from("services").select("id, name, price_pence, billing_interval").eq("workspace_id", wsId).order("position"),
    supabase.from("stripe_accounts").select("charges_enabled").eq("workspace_id", wsId).maybeSingle(),
    supabase.from("bank_accounts").select("workspace_id").eq("workspace_id", wsId).maybeSingle(),
  ])
  return { services: services ?? [], card: cardConfigured() && Boolean(acct?.charges_enabled), bank: Boolean(bank) }
}
