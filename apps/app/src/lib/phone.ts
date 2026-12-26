import "server-only"
import { getScope, getUser, hasAccess } from "@/lib/dal"
import { contactHref, messageHref, type ContactDetails } from "@/lib/clients"
import { nutritionMessage, planMessage } from "@/lib/messages"
import { phoneToken, withPhoneToken } from "@/lib/phone-token"
import { getPlan } from "@/lib/data/plan"
import { openSeats, planCost, pounds, type PlanGate } from "@/lib/plan"
import { createClient } from "@/lib/supabase/server"

/**
 * What /api/phone, the iPhone app's side of Practice, is built from. Each route calls the same functions the
 * website does and sends back only what the app shows. Versions of the app stay on phones for months, so add
 * to what a route returns freely, but don't rename or remove anything.
 */

/** `code` tells the app what to do: sign_in, waiting, setup, plan, or nothing beyond showing the message. */
export class PhoneError extends Error {
  constructor(readonly status: number, message: string, readonly code: string | null = null) { super(message) }
}
export const notFound = (what: string) => new PhoneError(404, `That ${what} isn’t there any more.`, "gone")

const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } })
const refuse = (e: PhoneError) => reply({ error: e.message, code: e.code }, e.status)

/** Whether the token is a coach's own sign-in. Tokens given to AI apps (they carry a client_id) are for /api/mcp only. */
async function signedIn() {
  const { data } = await (await createClient()).auth.getClaims(phoneToken())
  const c = data?.claims
  return Boolean(c?.sub && c.role === "authenticated" && !c.client_id)
}

async function hasPractice() {
  const { id } = await getUser()
  const { data, error } = await (await createClient()).from("workspace_members").select("workspace_id").eq("user_id", id).limit(1).maybeSingle()
  if (error) throw error
  return Boolean(data)
}

/** Does the work as the coach whose token came with the request, or gives null when there isn't a good one. */
export async function asPhone<T>(headers: Headers, work: () => Promise<T>): Promise<T | null> {
  const token = /^Bearer (\S+)$/.exec(headers.get("authorization") ?? "")?.[1]
  return token ? withPhoneToken(token, async () => ((await signedIn()) && (await hasAccess()) && (await hasPractice()) ? work() : null)) : null
}

/** A route for the app: checks who's asking, does the work as them, and answers in JSON. */
export function forPhone<C = unknown>(work: (req: Request, ctx: C) => Promise<unknown>) {
  const route = async (req: Request, ctx: C): Promise<Response> => {
    const token = /^Bearer (\S+)$/.exec(req.headers.get("authorization") ?? "")?.[1]
    const signIn = new PhoneError(401, "Please sign in again.", "sign_in")
    if (!token) return refuse(signIn)
    return withPhoneToken(token, async () => {
      try {
        if (!(await signedIn())) return refuse(signIn)
        const [access, practice] = await Promise.all([hasAccess(), hasPractice()])
        if (!access) return refuse(new PhoneError(403, "Your account is waiting to be approved. We’ll email you when it’s ready.", "waiting"))
        if (!practice) return refuse(new PhoneError(403, "Finish setting up your practice on the web, then come back here.", "setup"))
        return reply((await work(req, ctx)) ?? { ok: true })
      } catch (e) {
        if (e instanceof PhoneError) return refuse(e)
        console.error("phone", new URL(req.url).pathname, e instanceof Error ? e.message : e)
        return refuse(new PhoneError(500, "Something went wrong. Please try again."))
      }
    })
  }
  // For /api/phone/many, which has already checked who's asking.
  return Object.assign(route, { work })
}

/** A change the app asked for that isn't one there is. */
export const unknownChange = () => new PhoneError(400, "Something went wrong. Please try again.")

/** The request's JSON, as an object. */
export async function bodyOf(req: Request): Promise<Record<string, unknown>> {
  const v: unknown = await req.json().catch(() => null)
  if (!v || typeof v !== "object" || Array.isArray(v)) throw unknownChange()
  return v as Record<string, unknown>
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** The [id] in the address. */
export async function idOf(ctx: { params: Promise<{ id: string }> }, what: string) {
  const { id } = await ctx.params
  if (!UUID.test(id)) throw notFound(what)
  return id
}

const TABLES = { client: "clients", "check-in": "check_ins", payment: "invoices", message: "inbox_items" } as const
/** Stops a change to something that has since been deleted: updating nothing isn't an error, so it would look saved. */
export async function mustExist(what: keyof typeof TABLES, id: string) {
  const { supabase, wsId } = await getScope()
  const { data, error } = await supabase.from(TABLES[what]).select("id").eq("id", id).eq("workspace_id", wsId).maybeSingle()
  if (error) throw error
  if (!data) throw notFound(what)
}

/** The practice's own page and settings are its owner's to change. */
export async function ownersOnly() {
  if ((await getScope()).workspace.role !== "owner") throw new PhoneError(403, "Only the practice’s owner can change this.")
}

/** Turns what an action reports into an answer the app can show. */
export function check<T extends { error?: string; gate?: PlanGate } | null>(res: T): NonNullable<T> {
  if (res?.gate) throw new PhoneError(402, "Your seats are all taken. Add one to make room for another client.", "plan")
  if (res?.error) throw new PhoneError(422, res.error)
  return res as NonNullable<T>
}

/**
 * Notes typed on a phone with no signal can arrive hours later. `was` is what they started from: if the notes have
 * been changed somewhere else since, keep both rather than lose either.
 */
export function mergeNotes(now: string | null, was: unknown, next: string) {
  const current = now ?? ""
  return typeof was !== "string" || current === was || next.includes(current) ? next : `${current}\n\n${next}`
}

/** An id the phone made up for something new, so sending it twice can't save it twice. */
export const newId = (v: unknown) => (typeof v === "string" && UUID.test(v) ? v.toLowerCase() : undefined)

/** The website's forms, filled in from JSON. */
export function toForm(fields: Record<string, unknown>) {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) {
    if (Array.isArray(v)) v.forEach((x) => form.append(k, String(x)))
    else if (v !== null && v !== undefined && v !== false) form.set(k, v === true ? "1" : String(v))
  }
  return form
}

type Contact = { preferred_contact: string | null; contact_handle: string | null; email: string | null; phone: string | null }
/** The ways to reach a client, the one they prefer first. */
export function waysToReach(c: Contact) {
  const out: { method: string; href: string }[] = []
  const add = (method: string, href: string | null) => { if (href && !out.some((o) => o.method === method)) out.push({ method, href }) }
  if (c.preferred_contact) add(c.preferred_contact, contactHref(c.preferred_contact, c.contact_handle, c.email, c.phone))
  // contactHref falls back to email when there's nothing to go on, which isn't what these are.
  if (c.phone) { add("phone", contactHref("phone", c.phone)); add("sms", contactHref("sms", c.phone)) }
  if (c.email) add("email", contactHref("email", c.email))
  return out.filter((o) => o.method === "email" || !o.href.startsWith("mailto:"))
}

/** A client's plan link in a message, ready to send the way they like to be reached. Null when that can't be given one. */
export function sendPlan(c: ContactDetails & { name: string }, kind: "training" | "nutrition", link: string) {
  const first = c.name.split(" ")[0]
  return kind === "training" ? messageHref(c, "Your training plan", planMessage(first, link)) : messageHref(c, "Your nutrition plan", nutritionMessage(first, link))
}

/** Whether there's a seat for another active client, and what they'd add to the bill, in words. */
export async function nextSeat() {
  const plan = await getPlan()
  const cost = (active: number) => planCost(active, plan.reserved, plan.free)
  const more = plan.unlimited || !plan.live ? 0 : cost(plan.active + 1) - cost(plan.active)
  return { open: plan.unlimited || openSeats(plan) > 0, note: more ? `Adds ${pounds(more)} a month from your next bill.` : null }
}
