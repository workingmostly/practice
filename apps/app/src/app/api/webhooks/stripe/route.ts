import { NextResponse } from "next/server"
import { verifyStripeSignature } from "@/lib/stripe"
import { createServiceClient } from "@/lib/supabase/server"

type StripeEvent = {
  type: string
  account?: string
  data: { object: Record<string, unknown> & { id: string; metadata?: Record<string, string> } }
}

/**
 * Connect webhook: payments on coaches' own Stripe accounts.
 * Marks payment requests paid or failed, and adds a task on Home when a payment fails.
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

  // Only trust events from the account that owns the invoice.
  async function findInvoice(where: { id?: string; linkId?: string }) {
    let q = admin.from("invoices").select("id, workspace_id, description, client_id")
    q = where.id ? q.eq("id", where.id) : q.eq("stripe_object_id", where.linkId!)
    const { data } = await q.maybeSingle()
    if (!data) return null
    const { data: acct } = await admin.from("stripe_accounts").select("account_id").eq("workspace_id", data.workspace_id).maybeSingle()
    return acct?.account_id === event.account ? data : null
  }

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      if (obj.payment_status !== "paid" && event.type === "checkout.session.completed") break
      const inv = await findInvoice({ linkId: obj.payment_link as string })
      if (inv) await admin.from("invoices").update({ status: "paid", paid_at: new Date().toISOString() }).eq("id", inv.id)
      break
    }
    case "invoice.paid": {
      // Renewals of a subscription started from a payment link.
      const invoiceId = (obj.subscription_details as { metadata?: Record<string, string> } | undefined)?.metadata?.practice_invoice_id
      if (!invoiceId) break
      const inv = await findInvoice({ id: invoiceId })
      if (inv) await admin.from("invoices").update({ status: "paid", paid_at: new Date().toISOString() }).eq("id", inv.id)
      break
    }
    case "checkout.session.async_payment_failed":
    case "invoice.payment_failed":
    case "payment_intent.payment_failed": {
      const invoiceId = obj.metadata?.practice_invoice_id
        ?? (obj.subscription_details as { metadata?: Record<string, string> } | undefined)?.metadata?.practice_invoice_id
      const inv = invoiceId ? await findInvoice({ id: invoiceId }) : obj.payment_link ? await findInvoice({ linkId: obj.payment_link as string }) : null
      if (!inv) break
      await admin.from("invoices").update({ status: "failed" }).eq("id", inv.id)
      const { data: client } = inv.client_id ? await admin.from("clients").select("name").eq("id", inv.client_id).maybeSingle() : { data: null }
      // One task per failed request (the unique key is a partial index, so check first).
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
