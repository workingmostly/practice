import "server-only"
import { after } from "next/server"
import type { SupabaseClient } from "@supabase/supabase-js"
import { cardConfigured, type CardStart, type CheckoutSession } from "@/lib/checkout"
import { env } from "@/lib/env"
import { freeSeats, gateFor, isLive, LEAST_SEATS, paidSeats, planCost, SEAT_PENCE, type PlanGate } from "@/lib/plan"
import { settleReferrals } from "@/lib/referral-rewards"
import { stripe } from "@/lib/stripe"
import { createServiceClient } from "@/lib/supabase/server"
import { tellTeam } from "@/lib/team"
import type { Database } from "@/lib/supabase/types"

/**
 * What coaches pay Practice, on Practice's own Stripe account. (What clients pay coaches is on each
 * coach's account: see checkout.ts.) Stripe is the record; practice_plans is a copy of what it last
 * said, refreshed by its webhook, after paying, on the Plan page, and once a day.
 */

type Db = SupabaseClient<Database>
type Card = { id: string; card?: { brand: string; last4: string; /** The bank. Stripe leaves it out for many cards. */ issuer?: string | null } | null }
type StripePlan = {
  id: string; status: string; cancel_at_period_end: boolean; created: number; metadata: Record<string, string>
  default_payment_method: Card | null
  items: { data: { id: string; quantity: number; current_period_end: number }[] }
  customer: { id: string; /** In pence. Below nothing is money off their next bills. */ balance?: number; invoice_settings?: { default_payment_method: Card | null } }
}

const countActive = async (db: Db, wsId: string) =>
  (await db.from("clients").select("id", { count: "exact", head: true }).eq("workspace_id", wsId).eq("status", "active")).count ?? 0
/** Their free seats: Infinity for a practice that was given everything. */
const countFree = async (db: Db, wsId: string) => {
  const { data } = await db.from("workspaces").select("*").eq("id", wsId).maybeSingle()
  return freeSeats(data?.bonus_free_clients, data?.unlimited)
}
const isUnlimited = async (db: Db, wsId: string) => (await countFree(db, wsId)) === Infinity
/** The seats to bill for: their active clients, and any joining them now, beyond the free ones. */
const seatsToBill = async (db: Db, wsId: string, reserved: number, adding = 0) => {
  const [active, free] = await Promise.all([countActive(db, wsId), countFree(db, wsId)])
  return paidSeats(active + adding, reserved, free)
}
/** Our copy of the plan. While it's running they hold at least one seat, whatever they asked for. */
async function planRow(db: Db, wsId: string) {
  const { data } = await db.from("practice_plans").select("*").eq("workspace_id", wsId).maybeSingle()
  return data && isLive(data.status) ? { ...data, reserved: Math.max(data.reserved, LEAST_SEATS) } : data
}

/* ---------- When clients change ---------- */

/** Whether making `adding` more clients active needs a card, or a yes to a new price, first. */
export async function checkPlan(db: Db, wsId: string, adding: number, confirmed = false): Promise<PlanGate | null> {
  if (adding <= 0) return null
  const [active, row, free] = await Promise.all([countActive(db, wsId), planRow(db, wsId), countFree(db, wsId)])
  const gate = gateFor(active, isLive(row?.status), adding, confirmed, row?.reserved, free)
  return gate?.kind === "confirm" ? { ...gate, nextBill: row?.cancel_at_period_end ? null : row?.period_end } : gate
}

/** The database's own refusal (enforce_client_limit), for when two people add at once. */
export const isPlanLimit = (error: { code?: string } | null) => error?.code === "PT402"

/**
 * After clients are added, paused, archived or deleted: tells Stripe about the new number once the page
 * has been answered. Returns the new monthly price when it changed, to show the coach.
 */
export async function clientsChanged(db: Db, wsId: string): Promise<number | null> {
  const [active, row, free] = await Promise.all([countActive(db, wsId), planRow(db, wsId), countFree(db, wsId)])
  if (!row || !isLive(row.status) || row.seats === paidSeats(active, row.reserved, free)) return null
  after(() => syncSeats(wsId))
  return planCost(active, row.reserved, free)
}

/** Makes the seats Stripe bills for match the active clients, or the seats they hold if that's more. Nothing is charged or given back now: the next bill is for however many there are then. */
export async function syncSeats(wsId: string) {
  if (!cardConfigured()) return
  const admin = createServiceClient()
  try {
    const row = await planRow(admin, wsId)
    if (!row?.stripe_subscription_id || !isLive(row.status)) return
    // They were given everything, so there's nothing left to pay for.
    if (await isUnlimited(admin, wsId)) { await endPlanNow(admin, wsId); await refreshPlan(wsId); return }
    const seats = await seatsToBill(admin, wsId, row.reserved)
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
  if (!sub) {
    // No plan yet, but they may have added a card ready for one.
    const customer = await stripe<StripePlan["customer"]>("GET", `customers/${row.stripe_customer_id}`, { expand: ["invoice_settings.default_payment_method"] })
    const saved = customer.invoice_settings?.default_payment_method?.card
    if (saved?.last4 !== (row.card_last4 ?? undefined) || saved?.brand !== (row.card_brand ?? undefined) || (saved?.issuer ?? null) !== row.card_issuer) {
      const { error } = await admin.from("practice_plans").update({ card_brand: saved?.brand ?? null, card_last4: saved?.last4 ?? null, card_issuer: saved?.issuer ?? null }).eq("workspace_id", wsId)
      if (error) throw new Error(error.message)
    }
    return false
  }
  const card = sub.default_payment_method ?? sub.customer.invoice_settings?.default_payment_method ?? null
  if (isLive(sub.status) && sub.default_payment_method) {
    // Checkout ties the card to the subscription; "Change card" changes the customer's. Keep one, so updating works.
    await stripe("POST", `customers/${sub.customer.id}`, { invoice_settings: { default_payment_method: sub.default_payment_method.id } })
    await stripe("POST", `subscriptions/${sub.id}`, { default_payment_method: "" })
  }
  const item = sub.items.data[0]
  const { error } = await admin.from("practice_plans").update({
    stripe_subscription_id: sub.id, status: sub.status, seats: item?.quantity ?? 0, reserved: Number(sub.metadata.reserved) || 0,
    period_end: item ? new Date(item.current_period_end * 1000).toISOString() : null,
    cancel_at_period_end: sub.cancel_at_period_end, credit_pence: Math.max(0, -(sub.customer.balance ?? 0)),
    card_brand: card?.card?.brand ?? null, card_last4: card?.card?.last4 ?? null, card_issuer: card?.card?.issuer ?? null,
  }).eq("workspace_id", wsId)
  if (error) throw new Error(error.message)
  if (isLive(sub.status) && !isLive(row.status)) {
    const seats = item?.quantity ?? 0
    tellTeam(async (db) => {
      const { data: ws } = await db.from("workspaces").select("name").eq("id", wsId).maybeSingle()
      return { key: `pro:${sub.id}`, wsId, title: `${ws?.name ?? "A practice"} went Pro`, body: `${seats} ${seats === 1 ? "seat" : "seats"}`, path: "/admin", button: "Open Admin" }
    })
  }
  if (isLive(sub.status)) await settleReferrals(admin, wsId, sub.customer.id).catch((e) => console.error("settleReferrals", e instanceof Error ? e.message : e))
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

/** The practice as Practice's own Stripe customer, made the first time it's needed. */
async function planCustomer(admin: Db, ws: { id: string; name: string }, email: string | null) {
  const row = await planRow(admin, ws.id)
  if (row?.stripe_customer_id) return row.stripe_customer_id
  const customer = await stripe<{ id: string }>("POST", "customers", { name: ws.name, email, metadata: { practice_workspace_id: ws.id } }, undefined, `plan-customer-${ws.id}`)
  const { error } = await admin.from("practice_plans").upsert({ workspace_id: ws.id, stripe_customer_id: customer.id })
  if (error) throw new Error(error.message)
  return customer.id
}

/** Closes the website's card form, so it can't be paid as well as another way. `processing`: it's been filled in, and the bank hasn't answered. */
async function closeCheckout(id: string | null) {
  if (!id) return null
  const old = await stripe<CheckoutSession>("GET", `checkout/sessions/${id}`)
  if (old.status === "open") await stripe("POST", `checkout/sessions/${old.id}/expire`)
  return old.status === "complete" && old.payment_status === "unpaid" ? "processing" as const : null
}

type Unpaid = { id: string; status: string; metadata: Record<string, string>; latest_invoice: { confirmation_secret?: { client_secret: string } | null } | null }
/** Plans begun in the iPhone app whose first payment never went through. Ends them all but `keep`, so none can be paid later as well as another. */
async function dropUnpaid(customer: string, keep?: (s: Unpaid) => boolean) {
  const { data } = await stripe<{ data: Unpaid[] }>("GET", "subscriptions", { customer, status: "incomplete", limit: 10, expand: ["data.latest_invoice.confirmation_secret"] })
  const kept = keep && data.find(keep)
  for (const s of data) if (s !== kept) await stripe("DELETE", `subscriptions/${s.id}`)
  return { kept, dropped: data.find((s) => s !== kept)?.id }
}

/**
 * Starts the plan on the card they've already saved. False if that card can't be charged like this, because
 * it was declined or their bank wants to check it's them: nothing has been taken, and the card form can do it.
 */
export async function startPlanOnSavedCard(wsId: string, adding: number, reserved = 0): Promise<boolean> {
  const admin = createServiceClient()
  if (await isUnlimited(admin, wsId)) return true
  // Straight from Stripe, so a plan already started somewhere else is never started twice.
  if (await refreshPlan(wsId)) return true
  const row = await planRow(admin, wsId)
  if (!row?.stripe_customer_id || !row.card_last4) return false
  const seats = await seatsToBill(admin, wsId, reserved, adding)
  if (!seats) return false
  // A card form left open elsewhere can't be paid as well.
  await closeCheckout(row.checkout_session_id)
  await dropUnpaid(row.stripe_customer_id)
  try {
    await stripe("POST", "subscriptions", {
      customer: row.stripe_customer_id, items: [{ price: await seatPrice(), quantity: seats }],
      // Paid now or not made at all.
      payment_behavior: "error_if_incomplete",
      metadata: { practice_workspace_id: wsId, reserved: String(reserved) },
    }, undefined, `plan-saved-${wsId}-${row.stripe_subscription_id ?? "first"}-${seats}-${reserved}-${Math.floor(Date.now() / 60_000)}`)
  } catch (e) {
    console.error("startPlanOnSavedCard", e instanceof Error ? e.message : e)
    return refreshPlan(wsId)
  }
  return refreshPlan(wsId)
}

/** The card form that starts a paid plan with room for `adding` more clients, or holding `reserved` paid seats. One per practice, reused while it's open. */
export async function startPlan(ws: { id: string; name: string }, email: string | null, adding: number, reserved = 0): Promise<CardStart> {
  if (!cardConfigured()) return { state: "error", error: "Card payments aren't set up yet. Please try again later." }
  try {
    const admin = createServiceClient()
    let row = await planRow(admin, ws.id)
    if (isLive(row?.status) || await isUnlimited(admin, ws.id)) return { state: "paid" }
    const seats = await seatsToBill(admin, ws.id, reserved, adding)
    if (!seats) return { state: "closed" }

    await dropUnpaid(await planCustomer(admin, ws, email))
    row = await planRow(admin, ws.id)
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

/** What the iPhone app needs to finish something with a card that's typed into it. The secret is only good for that one thing. */
export type CardSecret = { key: string; secret: string }
const cardSecret = (secret: string): CardSecret => ({ key: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!, secret })

/**
 * Starts a paid plan holding `reserved` paid seats, for the iPhone app's own card form. It isn't a plan until its first
 * payment goes through. Trying again carries on with the same one, so it can't be paid for twice.
 */
export async function startPlanInApp(ws: { id: string; name: string }, email: string | null, reserved: number): Promise<CardSecret | "live" | "processing"> {
  if (!cardConfigured()) throw new Error("Card payments aren't set up")
  const admin = createServiceClient()
  // Straight from Stripe, so a plan already started somewhere else is never started twice.
  if (await isUnlimited(admin, ws.id) || await refreshPlan(ws.id)) return "live"
  const seats = await seatsToBill(admin, ws.id, reserved)
  if (!seats) throw new Error("No seats to pay for")
  const customer = await planCustomer(admin, ws, email)
  if (await closeCheckout((await planRow(admin, ws.id))!.checkout_session_id) === "processing") return "processing"
  const { kept, dropped } = await dropUnpaid(customer, (s) => s.metadata.seats === String(seats) && s.metadata.reserved === String(reserved) && Boolean(s.latest_invoice?.confirmation_secret))
  const sub = kept ?? await stripe<Unpaid>("POST", "subscriptions", {
    customer, items: [{ price: await seatPrice(), quantity: seats }],
    payment_behavior: "default_incomplete", payment_settings: { save_default_payment_method: "on_subscription" },
    metadata: { practice_workspace_id: ws.id, seats: String(seats), reserved: String(reserved) },
    expand: ["latest_invoice.confirmation_secret"],
  }, undefined, `plan-app-${ws.id}-${dropped ?? "first"}-${seats}-${reserved}-${Math.floor(Date.now() / 60_000)}`)
  // Money off from before covered it, so there was nothing to pay.
  if (isLive(sub.status)) { await refreshPlan(ws.id); return "live" }
  const secret = sub.latest_invoice?.confirmation_secret?.client_secret
  if (!secret) throw new Error("Stripe gave no payment to make")
  return cardSecret(secret)
}

/** To save a card typed into the iPhone app. Nothing is charged. */
export async function newCard(ws: { id: string; name: string }, email: string | null): Promise<CardSecret> {
  const customer = await planCustomer(createServiceClient(), ws, email)
  const made = await stripe<{ client_secret: string }>("POST", "setup_intents", { customer, usage: "off_session", allowed_payment_method_types: ["card"], metadata: { practice_workspace_id: ws.id } })
  return cardSecret(made.client_secret)
}

/** Makes a card they've just saved the one their bills are paid with. False if it's somebody else's, or was never finished. */
export async function keepCard(wsId: string, setupIntent: string): Promise<boolean> {
  const row = await planRow(createServiceClient(), wsId)
  const made = await stripe<{ status: string; customer: string | null; payment_method: string | null }>("GET", `setup_intents/${setupIntent}`)
  if (!row?.stripe_customer_id || made.customer !== row.stripe_customer_id || made.status !== "succeeded" || !made.payment_method) return false
  await stripe("POST", `customers/${row.stripe_customer_id}`, { invoice_settings: { default_payment_method: made.payment_method } })
  // A plan can have a card of its own, which would be used instead.
  if (row.stripe_subscription_id && isLive(row.status)) await stripe("POST", `subscriptions/${row.stripe_subscription_id}`, { default_payment_method: "" })
  await refreshPlan(wsId)
  return true
}

/** Holds this many paid seats, filled or not, from the next bill. New ones can be used straight away. */
export async function setReserved(wsId: string, reserved: number) {
  const admin = createServiceClient()
  const row = await planRow(admin, wsId)
  if (!row?.stripe_subscription_id || !isLive(row.status)) throw new Error("No plan to change")
  reserved = Math.max(reserved, LEAST_SEATS)
  const sub = await stripe<StripePlan>("GET", `subscriptions/${row.stripe_subscription_id}`)
  await stripe("POST", `subscriptions/${sub.id}`, {
    items: [{ id: sub.items.data[0].id, quantity: await seatsToBill(admin, wsId, reserved) }],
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

/** Ends the plan now: the practice is being deleted, or was given everything for free. Throws if Stripe can't, so nobody keeps being charged. */
export async function endPlanNow(db: Db, wsId: string) {
  const row = await planRow(db, wsId)
  if (row?.stripe_subscription_id && isLive(row.status)) await stripe("DELETE", `subscriptions/${row.stripe_subscription_id}`)
}

/** Cards, Apple Pay and Google Pay: Stripe's page would otherwise offer every way to pay the account has on, like Pix. */
async function cardsOnly() {
  const on = { display_preference: { preference: "on" } }
  const made = await stripe<{ id: string } & Record<string, { display_preference?: { value: string } } | string>>(
    "POST", "payment_method_configurations", { name: "Practice subscriptions", card: on, apple_pay: on, google_pay: on }, undefined, "plan-cards-only")
  const others = Object.entries(made).flatMap(([k, v]) => (typeof v === "object" && v?.display_preference?.value === "on" && !["card", "apple_pay", "google_pay"].includes(k) ? [k] : []))
  if (others.length) await stripe("POST", `payment_method_configurations/${made.id}`, Object.fromEntries(others.map((k) => [k, { display_preference: { preference: "off" } }])))
  return made.id
}

/** Stripe's own page for the billing address and VAT number, or, with `card`, straight to adding or changing the card. */
export async function planPortal(ws: { id: string; name: string }, email: string | null, card = false, back = `${env.siteUrl}/settings?tab=subscription`): Promise<string> {
  const customer = await planCustomer(createServiceClient(), ws, email)
  const { data } = await stripe<{ data: { id: string; metadata: Record<string, string> }[] }>("GET", "billing_portal/configurations", { active: true, limit: 100 })
  const config = data.find((c) => c.metadata.practice === "plan-cards") ?? await stripe<{ id: string }>("POST", "billing_portal/configurations", {
    metadata: { practice: "plan-cards" },
    features: {
      payment_method_update: { enabled: true, payment_method_configuration: await cardsOnly() }, invoice_history: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ["email", "address", "tax_id"] },
      // Cancelling is in Practice, where we can say what happens to their clients.
      subscription_cancel: { enabled: false },
    },
  }, undefined, "plan-portal-cards")
  const session = await stripe<{ url: string }>("POST", "billing_portal/sessions", {
    customer, configuration: config.id, return_url: back,
    ...(card ? { flow_data: { type: "payment_method_update", after_completion: { type: "redirect", redirect: { return_url: back } } } } : {}),
  })
  return session.url
}

export type PlanInvoice = { id: string; at: string; /** What they paid, after any money off. */ pence: number; status: string; url: string | null }

/** The last year's bills. None if Stripe can't be reached: the page still works. */
export async function planBills(wsId: string): Promise<PlanInvoice[]> {
  if (!cardConfigured()) return []
  try {
    const row = await planRow(createServiceClient(), wsId)
    if (!row?.stripe_customer_id) return []
    const { data } = await stripe<{ data: { id: string; created: number; total: number; amount_due: number; status: string; hosted_invoice_url: string | null }[] }>("GET", "invoices", { customer: row.stripe_customer_id, limit: 12 })
    return data.filter((i) => i.total > 0 && ["paid", "open", "uncollectible"].includes(i.status))
      .map((i) => ({ id: i.id, at: new Date(i.created * 1000).toISOString(), pence: i.amount_due, status: i.status, url: i.hosted_invoice_url }))
  } catch (e) {
    console.error("planBills", e instanceof Error ? e.message : e)
    return []
  }
}
