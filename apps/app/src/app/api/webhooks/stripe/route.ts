import { NextResponse } from "next/server"
import { stripe, verifyStripeSignature } from "@/lib/stripe"
import { createServiceClient } from "@/lib/supabase/server"
import { fromStripeStatus, type Interval } from "@/lib/subscriptions"

type Obj = Record<string, unknown> & { id: string; metadata?: Record<string, string> }
type StripeEvent = { type: string; account?: string; data: { object: Obj } }

type StripeSubscription = Obj & {
  status: string
  pause_collection?: unknown
  current_period_end?: number
  items?: { data?: { current_period_end?: number; price?: { recurring?: { interval?: string; interval_count?: number } } }[] }
}

const dateOf = (unix?: number) => (unix ? new Date(unix * 1000).toISOString().slice(0, 10) : null)

/** Practice's period for a Stripe price's repeat. */
function intervalOf(sub: StripeSubscription): Interval {
  const r = sub.items?.data?.[0]?.price?.recurring
  if (r?.interval === "week") return r.interval_count === 4 ? "four_weeks" : "week"
  return "month"
}

/** The subscription a Stripe invoice belongs to, in both the older and newer API shapes. */
function invoiceSubscription(obj: Obj) {
  const parent = (obj.parent as { subscription_details?: { subscription?: string; metadata?: Record<string, string> } } | undefined)?.subscription_details
  const legacy = obj.subscription_details as { metadata?: Record<string, string> } | undefined
  return {
    stripeId: (typeof obj.subscription === "string" ? obj.subscription : null) ?? parent?.subscription ?? null,
    meta: legacy?.metadata ?? parent?.metadata ?? {},
  }
}

/**
 * Connect webhook: payments on coaches' own Stripe accounts.
 * Marks payment requests paid or failed (with a task on Home when one fails), keeps subscriptions in
 * step with Stripe, and adds each renewal to the payments list as its own payment.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret) return NextResponse.json({ error: "not configured" }, { status: 503 })
  const payload = await request.text()
  if (!verifyStripeSignature(payload, request.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "bad signature" }, { status: 400 })
  }
  const event = JSON.parse(payload) as StripeEvent
  const admin = createServiceClient()
  const obj = event.data.object

  // Only trust events from the Stripe account of the practice the row belongs to.
  async function ownedBy(workspaceId: string) {
    const { data: acct } = await admin.from("stripe_accounts").select("account_id").eq("workspace_id", workspaceId).maybeSingle()
    return Boolean(event.account) && acct?.account_id === event.account
  }

  async function findInvoice(where: { id?: string; linkId?: string }) {
    let q = admin.from("invoices").select("id, workspace_id, description, client_id, service_id, subscription_id, currency")
    q = where.id ? q.eq("id", where.id) : q.eq("stripe_object_id", where.linkId!)
    const { data } = await q.maybeSingle()
    return data && (await ownedBy(data.workspace_id)) ? data : null
  }

  /**
   * Brings Practice's record of a Stripe subscription up to date, creating it if Practice hasn't
   * seen it before (a subscription started before Practice kept them, found from its first request).
   */
  async function syncSubscription(sub: StripeSubscription) {
    const meta = sub.metadata ?? {}
    let { data: row } = await admin.from("subscriptions").select("id, workspace_id").eq("stripe_subscription_id", sub.id).maybeSingle()
    if (!row && meta.practice_subscription_id) {
      ({ data: row } = await admin.from("subscriptions").select("id, workspace_id").eq("id", meta.practice_subscription_id).maybeSingle())
    }
    const first = !row && meta.practice_invoice_id ? await findInvoice({ id: meta.practice_invoice_id }) : null
    if (!row && first?.subscription_id) {
      ({ data: row } = await admin.from("subscriptions").select("id, workspace_id").eq("id", first.subscription_id).maybeSingle())
    }
    const status = fromStripeStatus(sub.status, Boolean(sub.pause_collection))
    const fields = {
      stripe_subscription_id: sub.id,
      status,
      next_due_on: status === "cancelled" ? null : dateOf(sub.items?.data?.[0]?.current_period_end ?? sub.current_period_end),
      cancelled_at: status === "cancelled" ? new Date().toISOString() : null,
    }
    if (row) {
      if (!(await ownedBy(row.workspace_id))) return null
      await admin.from("subscriptions").update(fields).eq("id", row.id)
      return row
    }
    if (!first) return null
    const { data: amount } = await admin.from("invoices").select("amount_pence").eq("id", first.id).single()
    const { data: created } = await admin.from("subscriptions").insert({
      workspace_id: first.workspace_id, client_id: first.client_id, service_id: first.service_id, description: first.description,
      amount_pence: amount!.amount_pence, currency: first.currency, billing_interval: intervalOf(sub), method: "stripe", ...fields,
    }).select("id, workspace_id").single()
    if (created) await admin.from("invoices").update({ subscription_id: created.id }).eq("id", first.id)
    return created
  }

  /** The Practice subscription a Stripe invoice is for, fetching the subscription from Stripe if need be. */
  async function subscriptionForInvoice(): Promise<{ id: string; workspace_id: string } | null> {
    const { stripeId, meta } = invoiceSubscription(obj)
    if (stripeId) {
      const { data } = await admin.from("subscriptions").select("id, workspace_id").eq("stripe_subscription_id", stripeId).maybeSingle()
      if (data) return (await ownedBy(data.workspace_id)) ? data : null
      if (event.account) {
        try { return await syncSubscription(await stripe<StripeSubscription>("GET", `subscriptions/${stripeId}`, {}, event.account)) } catch { /* fall through */ }
      }
    }
    if (meta.practice_subscription_id) {
      const { data } = await admin.from("subscriptions").select("id, workspace_id").eq("id", meta.practice_subscription_id).maybeSingle()
      if (data) return (await ownedBy(data.workspace_id)) ? data : null
    }
    return null
  }

  /** A renewal's own payment row, paid or failed: one per Stripe invoice. */
  async function recordRenewal(status: "paid" | "failed") {
    const sub = await subscriptionForInvoice()
    if (!sub) return null
    const { data: s } = await admin.from("subscriptions").select("client_id, service_id, description, currency").eq("id", sub.id).single()
    const row = {
      workspace_id: sub.workspace_id, subscription_id: sub.id, client_id: s!.client_id, service_id: s!.service_id,
      description: s!.description, currency: s!.currency, kind: "payment_link", status,
      amount_pence: Number(status === "paid" ? obj.amount_paid : obj.amount_due) || 1,
      paid_at: status === "paid" ? new Date().toISOString() : null,
      url: (obj.hosted_invoice_url as string | undefined) ?? null,
      stripe_object_id: obj.id,
    }
    const { data: existing } = await admin.from("invoices").select("id").eq("stripe_object_id", obj.id).maybeSingle()
    if (existing) {
      await admin.from("invoices").update({ status: row.status, paid_at: row.paid_at }).eq("id", existing.id)
      return { id: existing.id, workspace_id: sub.workspace_id, client_id: row.client_id, description: row.description }
    }
    const { data: created } = await admin.from("invoices").insert({ ...row, due_on: new Date().toISOString().slice(0, 10) }).select("id").single()
    return created ? { id: created.id, workspace_id: sub.workspace_id, client_id: row.client_id, description: row.description } : null
  }

  /** A task on Home for a failed payment, once per payment. */
  async function failedTask(inv: { id: string; workspace_id: string; client_id: string | null; description: string }) {
    const { data: client } = inv.client_id ? await admin.from("clients").select("name").eq("id", inv.client_id).maybeSingle() : { data: null }
    const task = {
      workspace_id: inv.workspace_id,
      client_id: inv.client_id,
      kind: "system" as const,
      system_key: `invoice_failed:${inv.id}`,
      title: `${client?.name ?? "A client"}'s payment failed: ${inv.description}`.slice(0, 200),
      due_at: new Date().toISOString(),
      done_at: null,
    }
    const { data: existing } = await admin.from("tasks").select("id").eq("workspace_id", inv.workspace_id).eq("system_key", task.system_key).maybeSingle()
    if (existing) await admin.from("tasks").update(task).eq("id", existing.id)
    else await admin.from("tasks").insert(task)
  }

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      if (obj.payment_status !== "paid" && event.type === "checkout.session.completed") break
      const inv = await findInvoice({ linkId: obj.payment_link as string })
      if (!inv) break
      await admin.from("invoices").update({ status: "paid", paid_at: new Date().toISOString() }).eq("id", inv.id)
      // The first payment of a subscription: it's running now.
      if (inv.subscription_id && typeof obj.subscription === "string") {
        await admin.from("subscriptions").update({ stripe_subscription_id: obj.subscription, status: "active" }).eq("id", inv.subscription_id)
      }
      break
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed": {
      await syncSubscription(obj as StripeSubscription)
      break
    }
    case "invoice.paid": {
      const { meta } = invoiceSubscription(obj)
      if (obj.billing_reason === "subscription_create") {
        // The first payment, made through the link: that's the original request.
        const inv = meta.practice_invoice_id ? await findInvoice({ id: meta.practice_invoice_id }) : null
        if (inv) await admin.from("invoices").update({ status: "paid", paid_at: new Date().toISOString() }).eq("id", inv.id)
      } else {
        await recordRenewal("paid")
      }
      break
    }
    case "invoice.payment_failed": {
      const { meta } = invoiceSubscription(obj)
      if (obj.billing_reason === "subscription_create") {
        const inv = meta.practice_invoice_id ? await findInvoice({ id: meta.practice_invoice_id }) : null
        if (!inv) break
        await admin.from("invoices").update({ status: "failed" }).eq("id", inv.id)
        await failedTask(inv)
      } else {
        const inv = await recordRenewal("failed")
        if (inv) await failedTask(inv)
      }
      break
    }
    case "checkout.session.async_payment_failed":
    case "payment_intent.payment_failed": {
      const invoiceId = obj.metadata?.practice_invoice_id
      const inv = invoiceId ? await findInvoice({ id: invoiceId }) : obj.payment_link ? await findInvoice({ linkId: obj.payment_link as string }) : null
      if (!inv) break
      await admin.from("invoices").update({ status: "failed" }).eq("id", inv.id)
      await failedTask(inv)
      break
    }
    case "account.updated": {
      await admin.from("stripe_accounts").update({
        charges_enabled: Boolean(obj.charges_enabled),
        details_submitted: Boolean(obj.details_submitted),
        updated_at: new Date().toISOString(),
      }).eq("account_id", obj.id)
      break
    }
  }
  return NextResponse.json({ received: true })
}
