"use server"

import { revalidatePath, updateTag } from "next/cache"
import { z } from "zod"
import { getScope, type CurrentWorkspace } from "@/lib/dal"
import { profileTag } from "@/lib/data/public-profile"
import { accountNumberValid, bankForIban, bankForSortCode, ibanValid, normaliseIban, sortCodeValid } from "@/lib/banks"
import { stripe, stripeConfigured } from "@/lib/stripe"

const Request = z.object({
  client_id: z.uuid().nullable(),
  service_id: z.uuid().nullable(),
  description: z.string().trim().min(1, "Say what it's for.").max(200),
  amount_pence: z.number().int().min(100, "The amount should be at least 1.00.").max(10_000_000),
  due_on: z.iso.date().nullable(),
  method: z.enum(["stripe", "bank", "manual"]),
})

export type RequestInput = z.input<typeof Request>

/**
 * A short reference for a bank transfer, so the coach can match the payment in their statement:
 * the client's surname (or PAY) and four characters. Within UK Faster Payments' 18 characters.
 */
function transferReference(clientName: string | null) {
  const word = (clientName?.trim().split(/\s+/).at(-1) ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) || "PAY"
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // no 0/O or 1/I to misread
  const tail = Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => alphabet[n % alphabet.length]).join("")
  return `${word}-${tail}`
}

/**
 * Creates a payment request: a Stripe payment link on the coach's own account, a bank transfer to the
 * practice's saved bank details (with a reference), or a manual one (cash, anything else).
 */
export async function createPaymentRequest(input: RequestInput): Promise<{ error?: string; url?: string | null; reference?: string }> {
  const parsed = Request.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const r = parsed.data
  const { supabase, wsId, workspace } = await getScope()

  let interval: string | null = null
  if (r.service_id) {
    const { data: svc } = await supabase.from("services").select("billing_interval").eq("id", r.service_id).eq("workspace_id", wsId).single()
    interval = svc?.billing_interval ?? null
  }

  let reference: string | null = null
  if (r.method === "bank") {
    const { data: bank } = await supabase.from("bank_accounts").select("workspace_id").eq("workspace_id", wsId).maybeSingle()
    if (!bank) return { error: "Add your bank details first, on the Billing page." }
    const { data: client } = r.client_id ? await supabase.from("clients").select("name").eq("id", r.client_id).eq("workspace_id", wsId).maybeSingle() : { data: null }
    reference = transferReference(client?.name ?? null)
  }

  const { data: invoice, error } = await supabase.from("invoices").insert({
    workspace_id: wsId,
    client_id: r.client_id,
    service_id: r.service_id,
    description: r.description,
    amount_pence: r.amount_pence,
    currency: workspace.currency,
    due_on: r.due_on,
    kind: r.method === "stripe" ? "payment_link" : r.method === "bank" ? "bank_transfer" : "manual",
    status: "open",
    reference,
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
  return { url: null, reference: reference ?? undefined }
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

const BankInput = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("uk"),
    account_name: z.string().trim().min(1, "Add the name on the account.").max(70),
    sort_code: z.string().transform((v) => v.replace(/[\s-]/g, "")).refine(sortCodeValid, "A sort code has 6 digits, like 04-00-04."),
    account_number: z.string().transform((v) => v.replace(/\s/g, "")).refine(accountNumberValid, "A UK account number has 8 digits."),
  }),
  z.object({
    kind: z.literal("iban"),
    account_name: z.string().trim().min(1, "Add the name on the account.").max(70),
    iban: z.string().transform(normaliseIban).refine(ibanValid, "That IBAN doesn't add up. Check it for a typo."),
    bic: z.string().trim().toUpperCase().regex(/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/, "A BIC has 8 or 11 letters and numbers.").nullable(),
  }),
])

export type BankInputValue = z.input<typeof BankInput>

/** Saves the practice's bank details for transfers, with the bank we recognise from them. Owner only. */
export async function saveBankDetails(input: BankInputValue): Promise<{ error?: string }> {
  const parsed = BankInput.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const d = parsed.data
  const { supabase, wsId, workspace } = await getScope()
  if (workspace.role !== "owner") return { error: "Only the practice owner can change the bank details." }
  const row = d.kind === "uk"
    ? { kind: d.kind, account_name: d.account_name, sort_code: d.sort_code, account_number: d.account_number, iban: null, bic: null, bank_id: bankForSortCode(d.sort_code)?.id ?? null }
    : { kind: d.kind, account_name: d.account_name, iban: d.iban, bic: d.bic, sort_code: null, account_number: null, bank_id: bankForIban(d.iban)?.id ?? null }
  const { error } = await supabase.from("bank_accounts").upsert({ workspace_id: wsId, ...row })
  if (error) return { error: "Couldn't save the bank details." }
  revalidatePath("/billing")
  return {}
}

export async function removeBankDetails(): Promise<{ error?: string }> {
  const { supabase, wsId, workspace } = await getScope()
  if (workspace.role !== "owner") return { error: "Only the practice owner can change the bank details." }
  const { error } = await supabase.from("bank_accounts").delete().eq("workspace_id", wsId)
  if (error) return { error: "Couldn't remove the bank details." }
  revalidatePath("/billing")
  return {}
}

const Service = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1, "Give the service a name.").max(120),
  description: z.string().trim().max(500).nullable(),
  price_pence: z.number().int().min(0).max(10_000_000),
  billing_interval: z.enum(["one_off", "week", "four_weeks", "month"]),
})

export type ServiceInput = z.input<typeof Service>

/** Services show on Billing and, when the coach chooses, on the profile: refresh both. */
const refreshServices = (ws: CurrentWorkspace) => {
  updateTag(profileTag(ws.handle))
  revalidatePath("/billing")
  revalidatePath("/profile")
}

/**
 * Adds or edits a service: what the practice sells and its price, used for payment requests (and
 * invoices later). A new one isn't on the profile until the coach adds it there.
 */
export async function saveService(input: ServiceInput): Promise<{ error?: string; id?: string }> {
  const parsed = Service.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { id, ...fields } = parsed.data
  const { supabase, wsId, workspace } = await getScope()
  if (id) {
    const { error } = await supabase.from("services").update(fields).eq("id", id).eq("workspace_id", wsId)
    if (error) return { error: "Couldn't save the service." }
    refreshServices(workspace)
    return { id }
  }
  const { count } = await supabase.from("services").select("id", { count: "exact", head: true }).eq("workspace_id", wsId)
  if ((count ?? 0) >= 20) return { error: "You can have up to 20 services." }
  const { data, error } = await supabase.from("services").insert({ ...fields, workspace_id: wsId, position: count ?? 0, published: false }).select("id").single()
  if (error) return { error: "Couldn't add the service." }
  refreshServices(workspace)
  return { id: data.id }
}

/** Deletes a service. Payment requests already made for it keep their amount and description. */
export async function deleteService(id: string): Promise<{ error?: string }> {
  if (!z.uuid().safeParse(id).success) return { error: "That service wasn't found." }
  const { supabase, wsId, workspace } = await getScope()
  const { error } = await supabase.from("services").delete().eq("id", id).eq("workspace_id", wsId)
  if (error) return { error: "Couldn't delete the service." }
  refreshServices(workspace)
  return {}
}
