import "server-only"
import { after } from "next/server"
import type { SupabaseClient } from "@supabase/supabase-js"
import { cardConfigured, type CardStart, type CheckoutSession } from "@/lib/checkout"
import { env } from "@/lib/env"
import { gateFor, isLive, LEAST_SEATS, paidSeats, planCost, SEAT_PENCE, type PlanGate } from "@/lib/plan"
import { stripe } from "@/lib/stripe"
import { createServiceClient } from "@/lib/supabase/server"
import type { Database } from "@/lib/supabase/types"

/**
 * What coaches pay Practice, on Practice's own Stripe account. (What clients pay coaches is on each
 * coach's account: see checkout.ts.) Stripe is the record; practice_plans is a copy of what it last
 * said, refreshed by its webhook, after paying, on the Plan page, and once a day.
 */

type Db = SupabaseClient<Database>
type Card = { id: string; card?: { brand: string; last4: string } | null }
type StripePlan = {
  id: string; status: string; cancel_at_period_end: boolean; created: number; metadata: Record<string, string>
  default_payment_method: Card | null
  items: { data: { id: string; quantity: number; current_period_end: number }[] }
  customer: { id: string; invoice_settings?: { default_payment_method: Card | null } }
}

const countActive = async (db: Db, wsId: string) =>
  (await db.from("clients").select("id", { count: "exact", head: true }).eq("workspace_id", wsId).eq("status", "active")).count ?? 0
/** Our copy of the plan. While it's running they hold at least one seat, whatever they asked for. */
async function planRow(db: Db, wsId: string) {
  const { data } = await db.from("practice_plans").select("*").eq("workspace_id", wsId).maybeSingle()
  return data && isLive(data.status) ? { ...data, reserved: Math.max(data.reserved, LEAST_SEATS) } : data
}

/* ---------- When clients change ---------- */

/** Whether making `adding` more clients active needs a card, or a yes to a new price, first. */
export async function checkPlan(db: Db, wsId: string, adding: number, confirmed = false): Promise<PlanGate | null> {
  if (adding <= 0) return null
  const [active, row] = await Promise.all([countActive(db, wsId), planRow(db, wsId)])
  const gate = gateFor(active, isLive(row?.status), adding, confirmed, row?.reserved)
  return gate?.kind === "confirm" ? { ...gate, nextBill: row?.cancel_at_period_end ? null : row?.period_end } : gate
}

/** The database's own refusal (enforce_client_limit), for when two people add at once. */
export const isPlanLimit = (error: { code?: string } | null) => error?.code === "PT402"

/**
 * After clients are added, paused, archived or deleted: tells Stripe about the new number once the page
 * has been answered. Returns the new monthly price when it changed, to show the coach.
 */
export async function clientsChanged(db: Db, wsId: string): Promise<number | null> {
  const [active, row] = await Promise.all([countActive(db, wsId), planRow(db, wsId)])
  if (!row || !isLive(row.status) || row.seats === paidSeats(active, row.reserved)) return null
  after(() => syncSeats(wsId))
  return planCost(active, row.reserved)
}

/** Makes the seats Stripe bills for match the active clients, or the seats they hold if that's more. Nothing is charged or given back now: the next bill is for however many there are then. */
export async function syncSeats(wsId: string) {
  if (!cardConfigured()) return
  const admin = createServiceClient()
  try {
    const row = await planRow(admin, wsId)
    if (!row?.stripe_subscription_id || !isLive(row.status)) return
    const seats = paidSeats(await countActive(admin, wsId), row.reserved)
    if (seats === row.seats) return
    const sub = await stripe<StripePlan>("GET", `subscriptions/${row.stripe_subscription_id}`)
    if (!isLive(sub.status)) { await refreshPlan(wsId); return }
    const item = sub.items.data[0]
    if (item.quantity !== seats) {
      await stripe("POST", `subscriptions/${sub.id}`, { items: [{ id: item.id, quantity: seats }], proration_behavior: "none" })
    }
    await admin.from("practice_plans").update({ seats }).eq("workspace_id", wsId)
  } catch (e) {
    // The daily check puts it right.
    console.error("syncSeats", e instanceof Error ? e.message : e)
  }
}

/** Daily: catches anything a webhook or a dropped request missed. */
export async function syncAllPlans() {
  if (!cardConfigured()) return 0
  const { data } = await createServiceClient().from("practice_plans").select("workspace_id, status").not("stripe_subscription_id", "is", null)
  const live = (data ?? []).filter((p) => isLive(p.status))
  for (const p of live) {
    await refreshPlan(p.workspace_id).catch((e) => console.error("refreshPlan", e instanceof Error ? e.message : e))
    await syncSeats(p.workspace_id)
  }
  return live.length
}

/* ---------- What Stripe says ---------- */

/** Copies the practice's subscription from Stripe. Returns whether a paid plan is running. */
export async function refreshPlan(wsId: string): Promise<boolean> {
  const admin = createServiceClient()
  const row = await planRow(admin, wsId)
  if (!row?.stripe_customer_id) return false
  const { data: subs } = await stripe<{ data: StripePlan[] }>("GET", "subscriptions", {
    customer: row.stripe_customer_id, status: "all", limit: 10,
    expand: ["data.default_payment_method", "data.customer.invoice_settings.default_payment_method"],
  })
  // The one that's running, else the latest. An abandoned first payment isn't a plan.
  const sub = subs.find((s) => isLive(s.status)) ?? subs.filter((s) => !s.status.startsWith("incomplete")).sort((a, b) => b.created - a.created)[0]
  if (!sub) return false
  const card = sub.default_payment_method ?? sub.customer.invoice_settings?.default_payment_method ?? null
  if (isLive(sub.status) && sub.default_payment_method) {
    // Checkout ties the card to the subscription; "Update card" changes the customer's. Keep one, so updating works.
    await stripe("POST", `customers/${sub.customer.id}`, { invoice_settings: { default_payment_method: sub.default_payment_method.id } })
    await stripe("POST", `subscriptions/${sub.id}`, { default_payment_method: "" })
  }
  const item = sub.items.data[0]
  const { error } = await admin.from("practice_plans").update({
    stripe_subscription_id: sub.id, status: sub.status, seats: item?.quantity ?? 0, reserved: Number(sub.metadata.reserved) || 0,
    period_end: item ? new Date(item.current_period_end * 1000).toISOString() : null,
    cancel_at_period_end: sub.cancel_at_period_end,
    card_brand: card?.card?.brand ?? null, card_last4: card?.card?.last4 ?? null,
  }).eq("workspace_id", wsId)
  if (error) throw new Error(error.message)
  return isLive(sub.status)
}

/* ---------- Starting, changing and ending ---------- */

/** The £2 price in whichever Stripe account the keys are for, made the first time it's needed. */
async function seatPrice() {
  const key = `practice_pro_seat_month_${SEAT_PENCE}`
  const { data } = await stripe<{ data: { id: string }[] }>("GET", "prices", { lookup_keys: [key], active: true, limit: 1 })
  if (data[0]) return data[0].id
  const made = await stripe<{ id: string }>("POST", "prices", {
    currency: "gbp", unit_amount: SEAT_PENCE, recurring: { interval: "month" }, lookup_key: key,
    product_data: { name: "Practice Pro", unit_label: "seat" },
  }, undefined, `price-${key}`)
  return made.id
}

/** The card form that starts a paid plan with room for `adding` more clients, or holding `reserved` paid seats. One per practice, reused while it's open. */
export async function startPlan(ws: { id: string; name: string }, email: string | null, adding: number, reserved = 0): Promise<CardStart> {
  if (!cardConfigured()) return { state: "error", error: "Card payments aren't set up yet. Please try again later." }
  try {
    const admin = createServiceClient()
    let row = await planRow(admin, ws.id)
    if (isLive(row?.status)) return { state: "paid" }
    const seats = paidSeats((await countActive(admin, ws.id)) + adding, reserved)
    if (!seats) return { state: "closed" }

    if (!row?.stripe_customer_id) {
      const customer = await stripe<{ id: string }>("POST", "customers", { name: ws.name, email, metadata: { practice_workspace_id: ws.id } }, undefined, `plan-customer-${ws.id}`)
      const { error } = await admin.from("practice_plans").upsert({ workspace_id: ws.id, stripe_customer_id: customer.id })
      if (error) throw new Error(error.message)
      row = await planRow(admin, ws.id)
    }
    const ready = (s: CheckoutSession): CardStart => s.client_secret
      ? { state: "ready", clientSecret: s.client_secret, publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!, needsEmail: false }
      : { state: "error", error: "The card form couldn't load. Please try again." }

    if (row!.checkout_session_id) {
      const old = await stripe<CheckoutSession>("GET", `checkout/sessions/${row!.checkout_session_id}`)
      if (old.status === "complete") {
        if (await refreshPlan(ws.id)) return { state: "paid" }
        if (old.payment_status === "unpaid") return { state: "processing" }
        // Paid for a plan that has since ended: they're starting again.
      } else if (old.status === "open") {
        if (old.metadata?.seats === String(seats) && old.metadata?.reserved === String(reserved)) return ready(old)
        await stripe("POST", `checkout/sessions/${old.id}/expire`)
      }
    }
    const metadata = { practice_workspace_id: ws.id, seats: String(seats), reserved: String(reserved) }
    const session = await stripe<CheckoutSession>("POST", "checkout/sessions", {
      ui_mode: "elements", mode: "subscription", customer: row!.stripe_customer_id,
      // Practice is the seller. Otherwise Stripe can be, for a further fee on every £2.
      managed_payments: { enabled: false },
      // Cards, which includes Apple Pay and Google Pay.
      allowed_payment_method_types: ["card"],
      return_url: `${env.siteUrl}/settings?tab=subscription`,
      line_items: [{ price: await seatPrice(), quantity: seats }],
      // Kept on the subscription, so the seats are only theirs once it's paid for.
      metadata, subscription_data: { metadata: { practice_workspace_id: ws.id, reserved: String(reserved) } },
    }, undefined, `plan-${ws.id}-${row!.checkout_session_id ?? "first"}-${seats}-${reserved}`)
    const { error } = await admin.from("practice_plans").update({ checkout_session_id: session.id }).eq("workspace_id", ws.id)
    if (error) throw new Error(error.message)
    return ready(session)
  } catch (e) {
    console.error("startPlan", e instanceof Error ? e.message : e)
    return { state: "error", error: "The card form couldn't load. Please try again." }
  }
}

/** Holds this many paid seats, filled or not, from the next bill. New ones can be used straight away. */
export async function setReserved(wsId: string, reserved: number) {
  const admin = createServiceClient()
  const row = await planRow(admin, wsId)
  if (!row?.stripe_subscription_id || !isLive(row.status)) throw new Error("No plan to change")
  reserved = Math.max(reserved, LEAST_SEATS)
  const sub = await stripe<StripePlan>("GET", `subscriptions/${row.stripe_subscription_id}`)
  await stripe("POST", `subscriptions/${sub.id}`, {
    items: [{ id: sub.items.data[0].id, quantity: paidSeats(await countActive(admin, wsId), reserved) }],
    metadata: { reserved: String(reserved) }, proration_behavior: "none",
  })
  await refreshPlan(wsId)
}

/** Stops the plan at the end of the month they've paid for, or takes that back. */
export async function setPlanEnding(wsId: string, ending: boolean) {
  const row = await planRow(createServiceClient(), wsId)
  if (!row?.stripe_subscription_id || !isLive(row.status)) throw new Error("No plan to change")
  await stripe("POST", `subscriptions/${row.stripe_subscription_id}`, { cancel_at_period_end: ending })
  await refreshPlan(wsId)
}

/** Ends the plan now: the practice is being deleted. Throws if Stripe can't, so nobody keeps being charged. */
export async function endPlanNow(db: Db, wsId: string) {
  const row = await planRow(db, wsId)
  if (row?.stripe_subscription_id && isLive(row.status)) await stripe("DELETE", `subscriptions/${row.stripe_subscription_id}`)
}

/** Stripe's own page for the billing address and VAT number, or, with `card`, straight to changing the card. */
export async function planPortal(wsId: string, card = false): Promise<string> {
  const row = await planRow(createServiceClient(), wsId)
  if (!row?.stripe_customer_id) throw new Error("No plan yet")
  const { data } = await stripe<{ data: { id: string; metadata: Record<string, string> }[] }>("GET", "billing_portal/configurations", { active: true, limit: 100 })
  const config = data.find((c) => c.metadata.practice === "plan") ?? await stripe<{ id: string }>("POST", "billing_portal/configurations", {
    metadata: { practice: "plan" },
    features: {
      payment_method_update: { enabled: true }, invoice_history: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ["email", "address", "tax_id"] },
      // Cancelling is in Practice, where we can say what happens to their clients.
      subscription_cancel: { enabled: false },
    },
  }, undefined, "plan-portal")
  const back = `${env.siteUrl}/settings?tab=subscription`
  const session = await stripe<{ url: string }>("POST", "billing_portal/sessions", {
    customer: row.stripe_customer_id, configuration: config.id, return_url: back,
    ...(card ? { flow_data: { type: "payment_method_update", after_completion: { type: "redirect", redirect: { return_url: back } } } } : {}),
  })
  return session.url
}

export type PlanInvoice = { id: string; at: string; pence: number; status: string; url: string | null }

/** The last year's bills. None if Stripe can't be reached: the page still works. */
export async function planBills(wsId: string): Promise<PlanInvoice[]> {
  if (!cardConfigured()) return []
  try {
    const row = await planRow(createServiceClient(), wsId)
    if (!row?.stripe_customer_id) return []
    const { data } = await stripe<{ data: { id: string; created: number; total: number; status: string; hosted_invoice_url: string | null }[] }>("GET", "invoices", { customer: row.stripe_customer_id, limit: 12 })
    return data.filter((i) => i.total > 0 && ["paid", "open", "uncollectible"].includes(i.status))
      .map((i) => ({ id: i.id, at: new Date(i.created * 1000).toISOString(), pence: i.total, status: i.status, url: i.hosted_invoice_url }))
  } catch (e) {
    console.error("planBills", e instanceof Error ? e.message : e)
    return []
  }
}
