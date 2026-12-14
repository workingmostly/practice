"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getScope } from "@/lib/dal"
import { stripe, stripeConfigured } from "@/lib/stripe"

const Request = z.object({
  client_id: z.uuid().nullable(),
  service_id: z.uuid().nullable(),
  description: z.string().trim().min(1, "Say what it's for.").max(200),
  amount_pence: z.number().int().min(100, "The amount should be at least 1.00.").max(10_000_000),
  due_on: z.iso.date().nullable(),
  method: z.enum(["stripe", "manual"]),
})

export type RequestInput = z.input<typeof Request>

/** Creates a payment request: a Stripe payment link on the coach's own account, or a manual one (bank transfer, cash). */
export async function createPaymentRequest(input: RequestInput): Promise<{ error?: string; url?: string | null }> {
  const parsed = Request.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const r = parsed.data
  const { supabase, wsId, workspace } = await getScope()

  let interval: string | null = null
  if (r.service_id) {
    const { data: svc } = await supabase.from("services").select("billing_interval").eq("id", r.service_id).eq("workspace_id", wsId).single()
    interval = svc?.billing_interval ?? null
  }

  const { data: invoice, error } = await supabase.from("invoices").insert({
    workspace_id: wsId,
    client_id: r.client_id,
    service_id: r.service_id,
    description: r.description,
    amount_pence: r.amount_pence,
    currency: workspace.currency,
    due_on: r.due_on,
    kind: r.method === "stripe" ? "payment_link" : "manual",
    status: "open",
  }).select("id").single()
  if (error || !invoice) return { error: "Couldn't create the request." }

  if (r.method === "stripe") {
    const { data: acct } = await supabase.from("stripe_accounts").select("account_id, charges_enabled").eq("workspace_id", wsId).maybeSingle()
    if (!stripeConfigured() || !acct?.charges_enabled) {
      await supabase.from("invoices").delete().eq("id", invoice.id)
      return { error: "Connect Stripe first, or record it as a manual payment." }
    }
    try {
      const recurring = interval && interval !== "one_off"
        ? interval === "four_weeks" ? { interval: "week", interval_count: 4 } : { interval }
        : undefined
      const link = await stripe<{ id: string; url: string }>("POST", "payment_links", {
        line_items: [{
          quantity: 1,
          price_data: {
            currency: workspace.currency.toLowerCase(),
            unit_amount: r.amount_pence,
            product_data: { name: r.description },
            ...(recurring ? { recurring } : {}),
          },
        }],
        ...(recurring ? {} : { restrictions: { completed_sessions: { limit: 1 } } }),
        metadata: { practice_invoice_id: invoice.id, practice_workspace_id: wsId },
        ...(recurring ? { subscription_data: { metadata: { practice_invoice_id: invoice.id } } } : { payment_intent_data: { metadata: { practice_invoice_id: invoice.id } } }),
        after_completion: { type: "hosted_confirmation", hosted_confirmation: { custom_message: `Thanks! ${workspace.name} has been notified.` } },
      }, acct.account_id)
      await supabase.from("invoices").update({ stripe_object_id: link.id, url: link.url }).eq("id", invoice.id)
      revalidatePath("/", "layout")
      return { url: link.url }
    } catch (e) {
      await supabase.from("invoices").delete().eq("id", invoice.id)
      return { error: e instanceof Error ? `Stripe: ${e.message}` : "Stripe couldn't create the link." }
    }
  }
  revalidatePath("/", "layout")
  return { url: null }
}

export async function setInvoiceStatus(id: string, status: "paid" | "void" | "open") {
  const { supabase, wsId } = await getScope()
  const { data: inv } = await supabase.from("invoices").select("stripe_object_id, kind").eq("id", id).eq("workspace_id", wsId).single()
  await supabase.from("invoices").update({ status, paid_at: status === "paid" ? new Date().toISOString() : null }).eq("id", id).eq("workspace_id", wsId)
  // Voiding a Stripe link switches it off so it can't be paid.
  if (status === "void" && inv?.kind === "payment_link" && inv.stripe_object_id && stripeConfigured()) {
    const { data: acct } = await supabase.from("stripe_accounts").select("account_id").eq("workspace_id", wsId).maybeSingle()
    if (acct) await stripe("POST", `payment_links/${inv.stripe_object_id}`, { active: false }, acct.account_id).catch(() => {})
  }
  if (status === "paid") await supabase.from("tasks").update({ done_at: new Date().toISOString() }).eq("workspace_id", wsId).eq("system_key", `invoice_failed:${id}`)
  revalidatePath("/", "layout")
}

export async function deleteInvoice(id: string) {
  await setInvoiceStatus(id, "void")
  const { supabase, wsId } = await getScope()
  await supabase.from("invoices").delete().eq("id", id).eq("workspace_id", wsId)
  revalidatePath("/", "layout")
}
