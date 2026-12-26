"use server"

import { revalidatePath, updateTag } from "next/cache"
import { z } from "zod"
import { getScope, type CurrentWorkspace } from "@/lib/dal"
import { profileTag } from "@/lib/data/public-profile"
import { accountNumberValid, bankForIban, bankForSortCode, ibanValid, normaliseIban, sortCodeValid } from "@/lib/banks"
import { cardConfigured, closeCard } from "@/lib/checkout"
import { messageHref } from "@/lib/clients"
import { env } from "@/lib/env"
import { refreshPhones } from "@/lib/notify"
import { MAX_PAYMENT_NOTE, payLink, payMessage, type Way } from "@/lib/pay"
import { stripe, stripeConfigured } from "@/lib/stripe"
import { addInterval, todayIn, transferReference, type Interval } from "@/lib/subscriptions"

const Request = z.object({
  client_id: z.uuid().nullable(),
  service_id: z.uuid().nullable(),
  description: z.string().trim().min(1, "Say what it's for.").max(200),
  amount_pence: z.number().int().min(100, "The amount should be at least 1.00.").max(10_000_000),
  due_on: z.iso.date().nullable(),
  /** either: the client picks card or bank transfer on the payment page. */
  method: z.enum(["either", "stripe", "bank", "manual"]),
  /** How often it repeats: a subscription, or a one-off payment. */
  repeat: z.enum(["one_off", "week", "four_weeks", "month"]).default("one_off"),
})

export type RequestInput = z.input<typeof Request>

/**
 * Creates a payment request, with its own page (/pay/<token>) where the client pays by card, on the
 * coach's own Stripe account, or by bank transfer to the practice's saved details. Or a manual one
 * (cash, anything else), which has no page.
 * With a repeat, it's the first payment of a subscription: by card, Stripe takes the rest; by bank
 * transfer or another way, Practice issues each next request on its due date.
 */
export async function createPaymentRequest(input: RequestInput): Promise<{ error?: string; url?: string; message?: string; send?: { href: string; label: string; method: string } | null }> {
  const parsed = Request.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const r = parsed.data
  const { supabase, wsId, workspace } = await getScope()

  const interval: Interval | null = r.repeat === "one_off" ? null : r.repeat
  // Card subscriptions renew by themselves and transfers don't, so a subscription is one or the other.
  if (interval && r.method === "either") return { error: "Choose card or bank transfer for a subscription." }
  const ways: Way[] = r.method === "either" ? ["card", "bank"] : r.method === "stripe" ? ["card"] : r.method === "bank" ? ["bank"] : []

  const [{ data: client }, { data: bank }, { data: acct }] = await Promise.all([
    r.client_id ? supabase.from("clients").select("name, email, phone, preferred_contact, contact_handle").eq("id", r.client_id).eq("workspace_id", wsId).maybeSingle() : { data: null },
    supabase.from("bank_accounts").select("workspace_id").eq("workspace_id", wsId).maybeSingle(),
    supabase.from("stripe_accounts").select("charges_enabled").eq("workspace_id", wsId).maybeSingle(),
  ])
  if (r.client_id && !client) return { error: "That client wasn't found." }
  if (ways.includes("bank") && !bank) return { error: "Add your bank details first, under Payment methods." }
  if (ways.includes("card") && !(cardConfigured() && acct?.charges_enabled)) return { error: "Connect Stripe first, under Payment methods." }

  // A subscription first, so its first payment belongs to it. By card it's pending until the client pays.
  const firstDue = r.due_on ?? todayIn(workspace.timezone)
  let subscriptionId: string | null = null
  if (interval) {
    const { data: sub, error: subError } = await supabase.from("subscriptions").insert({
      workspace_id: wsId, client_id: r.client_id, service_id: r.service_id, description: r.description,
      amount_pence: r.amount_pence, currency: workspace.currency, billing_interval: interval, method: r.method,
      status: r.method === "stripe" ? "pending" : "active", started_on: firstDue,
      next_due_on: r.method === "stripe" ? null : addInterval(firstDue, interval),
    }).select("id").single()
    if (subError || !sub) return { error: "Couldn't set up the subscription." }
    subscriptionId = sub.id
  }

  const { data: invoice, error } = await supabase.from("invoices").insert({
    workspace_id: wsId,
    client_id: r.client_id,
    service_id: r.service_id,
    description: r.description,
    amount_pence: r.amount_pence,
    currency: workspace.currency,
    due_on: subscriptionId ? firstDue : r.due_on,
    subscription_id: subscriptionId,
    kind: ways.includes("card") ? "payment_link" : ways.length ? "bank_transfer" : "manual",
    ways,
    status: "open",
    reference: ways.includes("bank") ? transferReference(client?.name ?? null) : null,
  }).select("pay_token").single()
  if (error || !invoice) {
    if (subscriptionId) await supabase.from("subscriptions").delete().eq("id", subscriptionId)
    return { error: "Couldn't create the request." }
  }
  refreshPhones(wsId)
  revalidatePath("/", "layout")
  if (!ways.length) return {}
  const url = payLink(env.siteUrl, invoice.pay_token)
  const message = payMessage(client?.name.split(" ")[0] ?? null, r.description, url)
  return { url, message, send: client ? messageHref(client, r.description, message) : null }
}

export async function setInvoiceStatus(id: string, status: "paid" | "void" | "open") {
  const { supabase, wsId } = await getScope()
  const { data: inv } = await supabase.from("invoices").select("checkout_session_id").eq("id", id).eq("workspace_id", wsId).single()
  await supabase.from("invoices").update({
    status, paid_at: status === "paid" ? new Date().toISOString() : null,
    ...(status === "open" ? { transfer_sent_at: null } : {}),
  }).eq("id", id).eq("workspace_id", wsId)
  // Paid another way, or voided: the card form can't be used any more.
  if (inv?.checkout_session_id && stripeConfigured()) {
    const account = await stripeAccount(supabase, wsId)
    if (account) await closeCard(account, inv.checkout_session_id)
  }
  refreshPhones(wsId)
  revalidatePath("/", "layout")
}

/** Notes that the coach has sent a reminder about an unpaid request. */
export async function markReminded(id: string) {
  if (!z.uuid().safeParse(id).success) return
  const { supabase, wsId } = await getScope()
  await supabase.from("invoices").update({ reminded_at: new Date().toISOString() }).eq("id", id).eq("workspace_id", wsId).in("status", ["open", "failed"])
  revalidatePath("/", "layout")
}

export async function deleteInvoice(id: string) {
  await setInvoiceStatus(id, "void")
  const { supabase, wsId } = await getScope()
  await supabase.from("invoices").delete().eq("id", id).eq("workspace_id", wsId)
  refreshPhones(wsId)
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

/** The note on every payment page, or none. Owner only, like the bank details. */
export async function savePaymentNote(input: string): Promise<{ error?: string }> {
  const parsed = z.string().trim().max(MAX_PAYMENT_NOTE, `Keep the note under ${MAX_PAYMENT_NOTE} characters.`).safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { supabase, wsId, workspace } = await getScope()
  if (workspace.role !== "owner") return { error: "Only the practice owner can change the note." }
  const { error } = await supabase.from("workspaces").update({ payment_note: parsed.data || null }).eq("id", wsId)
  if (error) return { error: "Couldn't save the note." }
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

async function subscriptionScope(id: string) {
  if (!z.uuid().safeParse(id).success) return null
  const scope = await getScope()
  const { data: sub } = await scope.supabase.from("subscriptions").select("id, method, status, stripe_subscription_id, billing_interval, next_due_on")
    .eq("id", id).eq("workspace_id", scope.wsId).maybeSingle()
  return sub ? { ...scope, sub } : null
}

async function stripeAccount(supabase: Awaited<ReturnType<typeof getScope>>["supabase"], wsId: string) {
  const { data } = await supabase.from("stripe_accounts").select("account_id").eq("workspace_id", wsId).maybeSingle()
  return data?.account_id ?? null
}

/**
 * Ends a subscription: no more payments. By card it's cancelled on Stripe straight away (what the
 * client has paid for stays paid); a waiting link stops working.
 */
export async function cancelSubscription(id: string): Promise<{ error?: string }> {
  const s = await subscriptionScope(id)
  if (!s) return { error: "That subscription wasn't found." }
  const { supabase, wsId, sub } = s
  if (sub.method === "stripe") {
    const account = await stripeAccount(supabase, wsId)
    try {
      if (sub.stripe_subscription_id && account) await stripe("DELETE", `subscriptions/${sub.stripe_subscription_id}`, {}, account)
      if (!sub.stripe_subscription_id && account) {
        // Not started yet: switch off the payment page it's waiting on.
        const { data: first } = await supabase.from("invoices").select("id, checkout_session_id").eq("subscription_id", id).in("status", ["open", "failed"]).maybeSingle()
        if (first) await supabase.from("invoices").update({ status: "void" }).eq("id", first.id)
        if (first?.checkout_session_id) await closeCard(account, first.checkout_session_id)
      }
    } catch (e) {
      return { error: e instanceof Error ? `Stripe: ${e.message}` : "Stripe couldn't cancel it." }
    }
  }
  await supabase.from("subscriptions").update({ status: "cancelled", cancelled_at: new Date().toISOString(), next_due_on: null }).eq("id", id)
  refreshPhones(wsId)
  revalidatePath("/", "layout")
  return {}
}

/**
 * Pauses a subscription, or carries it on. By card, Stripe stops collecting while it's paused; by bank
 * transfer or another way, no new requests are issued. Carrying on picks up from the next due date.
 */
export async function setSubscriptionPaused(id: string, paused: boolean): Promise<{ error?: string }> {
  const s = await subscriptionScope(id)
  if (!s) return { error: "That subscription wasn't found." }
  const { supabase, wsId, workspace, sub } = s
  if (sub.status === "cancelled" || sub.status === "pending") return { error: "Only a running subscription can be paused." }
  if (sub.method === "stripe") {
    const account = await stripeAccount(supabase, wsId)
    if (!account || !sub.stripe_subscription_id) return { error: "Stripe isn't connected." }
    try {
      await stripe("POST", `subscriptions/${sub.stripe_subscription_id}`, { pause_collection: paused ? { behavior: "void" } : "" }, account)
    } catch (e) {
      return { error: e instanceof Error ? `Stripe: ${e.message}` : "Stripe couldn't change it." }
    }
    await supabase.from("subscriptions").update({ status: paused ? "paused" : "active" }).eq("id", id)
  } else {
    // Carrying on: the next payment is the first due date from today.
    const today = todayIn(workspace.timezone)
    let next = sub.next_due_on ?? today
    while (next < today) next = addInterval(next, sub.billing_interval as Interval)
    await supabase.from("subscriptions").update(paused ? { status: "paused" } : { status: "active", next_due_on: next }).eq("id", id)
  }
  revalidatePath("/", "layout")
  return {}
}
