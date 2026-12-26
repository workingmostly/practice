import "server-only"
import type { McpScope } from "./auth"
import { SPORTS, toSession } from "@/lib/conditioning"
import { CONTACT_METHODS, NUTRITION_APPS, TRAINING_APPS, labelOf } from "@/lib/clients"
import { formatMoney } from "@/lib/format"
import { ANSWERS, labelIn, OFTEN, toItems, WHEN } from "@/lib/supplements"

/**
 * What the Practice MCP tools read. Every query filters by the coach's workspace and runs as the
 * coach, so Row Level Security applies too. Answers are plain objects for the AI to work with:
 * dates as readable text in the coach's timezone, money formatted in their currency.
 */

const DAY = 86_400_000
/** Check-ins that took place. A past one still marked upcoming is waiting for review, as in the app. */
const HAPPENED = ["done", "to_review", "upcoming"]
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function when(iso: string | null | undefined, tz: string, withTime = true) {
  if (!iso) return null
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}), timeZone: tz,
  }).format(new Date(iso))
}

const daysAgo = (iso: string, now: number) => Math.max(0, Math.floor((now - new Date(iso).getTime()) / DAY))
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`

/** Finds one client by id or by (part of) their name. */
async function findClient(s: McpScope, query: string) {
  const q = query.trim()
  let req = s.supabase.from("clients").select("id, name, status").eq("workspace_id", s.wsId)
  req = UUID.test(q) ? req.eq("id", q) : req.ilike("name", like(q))
  const { data } = await req.order("name").limit(10)
  const rows = data ?? []
  const exact = rows.filter((r) => r.name.toLowerCase() === q.toLowerCase())
  if (exact.length === 1) return { client: exact[0] }
  if (rows.length === 1) return { client: rows[0] }
  if (rows.length === 0) return { error: `No client matches “${q}”.` }
  return { error: `More than one client matches “${q}”: ${rows.map((r) => r.name).join(", ")}. Ask which one.` }
}

// ---- clients ----

export async function listClients(s: McpScope, status: string) {
  const now = new Date()
  let q = s.supabase.from("clients")
    .select("id, name, status, goals, training_app, nutrition_app, preferred_contact, started_on")
    .eq("workspace_id", s.wsId)
  if (status !== "all") q = q.eq("status", status)
  const { data: clients } = await q.order("name").limit(500)
  const ids = (clients ?? []).map((c) => c.id)
  if (!ids.length) return { clients: [] }

  const [programs, plans, events, checkIns] = await Promise.all([
    s.supabase.from("client_programs").select("client_id, programs(name)").eq("workspace_id", s.wsId).eq("is_current", true).in("client_id", ids),
    s.supabase.from("client_nutrition").select("client_id, nutrition_plans(name, calories, protein_g)").eq("workspace_id", s.wsId).eq("is_current", true).in("client_id", ids),
    s.supabase.from("events").select("client_id, title, starts_at").eq("workspace_id", s.wsId).neq("status", "cancelled")
      .gte("starts_at", now.toISOString()).in("client_id", ids).order("starts_at").limit(1000),
    s.supabase.from("check_ins").select("client_id, scheduled_at").eq("workspace_id", s.wsId).in("status", HAPPENED)
      .lte("scheduled_at", new Date(now.getTime() - 30 * 60_000).toISOString())
      .in("client_id", ids).order("scheduled_at", { ascending: false }).limit(2000),
  ])
  const first = <T extends { client_id: string | null }>(rows: T[] | null) => {
    const m = new Map<string, T>()
    for (const r of rows ?? []) if (r.client_id && !m.has(r.client_id)) m.set(r.client_id, r)
    return m
  }
  const prog = first(programs.data), plan = first(plans.data), next = first(events.data), last = first(checkIns.data)

  return {
    clients: (clients ?? []).map((c) => {
      const p = prog.get(c.id)?.programs
      const n = plan.get(c.id)?.nutrition_plans as { name: string; calories: number | null; protein_g: number | null } | null | undefined
      const e = next.get(c.id)
      const l = last.get(c.id)?.scheduled_at
      return {
        id: c.id,
        name: c.name,
        status: c.status,
        goals: c.goals,
        program: p ? { name: p.name } : null,
        nutrition: n ? { name: n.name, calories: n.calories, protein_g: n.protein_g } : null,
        next_session: e ? { title: e.title, when: when(e.starts_at, s.timezone) } : null,
        last_check_in: l ? { when: when(l, s.timezone, false), days_ago: daysAgo(l, now.getTime()) } : null,
        training_app: labelOf(TRAINING_APPS, c.training_app),
        nutrition_app: labelOf(NUTRITION_APPS, c.nutrition_app),
        preferred_contact: labelOf(CONTACT_METHODS, c.preferred_contact),
      }
    }),
  }
}

export async function getClient(s: McpScope, query: string) {
  const found = await findClient(s, query)
  if ("error" in found) return found
  const id = found.client.id
  const now = new Date()
  const [{ data: c }, program, plan, supplements, events, checkIns, invoices] = await Promise.all([
    s.supabase.from("clients").select("*").eq("workspace_id", s.wsId).eq("id", id).single(),
    s.supabase.from("client_programs").select("starts_on, ends_on, programs(id, name, weeks)").eq("workspace_id", s.wsId).eq("client_id", id).eq("is_current", true).maybeSingle(),
    s.supabase.from("client_nutrition").select("starts_on, nutrition_plans(name, calories, protein_g, carbs_g, fat_g, notes, extras, supplements)").eq("workspace_id", s.wsId).eq("client_id", id).eq("is_current", true).maybeSingle(),
    // Not the client's own note: it can be about their health.
    s.supabase.from("client_supplements").select("items, answer").eq("workspace_id", s.wsId).eq("client_id", id).maybeSingle(),
    s.supabase.from("events").select("title, kind, starts_at, location").eq("workspace_id", s.wsId).eq("client_id", id).neq("status", "cancelled")
      .gte("starts_at", now.toISOString()).order("starts_at").limit(5),
    s.supabase.from("check_ins").select("scheduled_at, status, notes").eq("workspace_id", s.wsId).eq("client_id", id)
      .order("scheduled_at", { ascending: false, nullsFirst: false }).limit(5),
    s.supabase.from("invoices").select("description, amount_pence, currency, status, due_on, paid_at, created_at").eq("workspace_id", s.wsId).eq("client_id", id)
      .order("created_at", { ascending: false }).limit(6),
  ])
  if (!c) return { error: "Client not found." }
  const p = program.data?.programs
  const n = plan.data?.nutrition_plans as { name: string; calories: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null; notes: string | null; extras: unknown; supplements: unknown } | null | undefined
  return {
    id: c.id,
    name: c.name,
    status: c.status,
    goals: c.goals,
    email: c.email,
    phone: c.phone,
    preferred_contact: labelOf(CONTACT_METHODS, c.preferred_contact),
    contact_handle: c.contact_handle,
    started: when(c.started_on, s.timezone, false),
    training_app: labelOf(TRAINING_APPS, c.training_app),
    nutrition_app: labelOf(NUTRITION_APPS, c.nutrition_app),
    notes: c.notes,
    program: p ? { id: p.id, name: p.name, weeks: p.weeks, started: when(program.data?.starts_on, s.timezone, false) } : null,
    nutrition_plan: n ? { ...n, supplements: undefined } : null,
    supplements: readable(supplements.data?.items ?? n?.supplements),
    taking_supplements: supplements.data?.answer ? labelIn(ANSWERS, supplements.data.answer) : null,
    upcoming: (events.data ?? []).map((e) => ({ title: e.title, kind: e.kind, when: when(e.starts_at, s.timezone), location: e.location })),
    recent_check_ins: (checkIns.data ?? []).map((k) => ({ when: when(k.scheduled_at, s.timezone), status: k.status, notes: k.notes })),
    recent_payments: (invoices.data ?? []).map((i) => ({
      description: i.description, amount: formatMoney(i.amount_pence, i.currency), status: i.status,
      due: when(i.due_on, s.timezone, false), paid: when(i.paid_at, s.timezone, false),
    })),
  }
}

// ---- check-ins ----

export async function listCheckIns(s: McpScope, days: number, status?: string) {
  const now = Date.now()
  const since = new Date(now - days * DAY).toISOString()
  let q = s.supabase.from("check_ins").select("scheduled_at, status, notes, clients(name)").eq("workspace_id", s.wsId)
    .gte("scheduled_at", since).lte("scheduled_at", new Date(now + days * DAY).toISOString())
  if (status) q = q.eq("status", status)
  const [{ data: checkIns }, { data: active }, { data: recent }] = await Promise.all([
    q.order("scheduled_at").limit(500),
    s.supabase.from("clients").select("id, name").eq("workspace_id", s.wsId).eq("status", "active").order("name"),
    s.supabase.from("check_ins").select("client_id, scheduled_at").eq("workspace_id", s.wsId).in("status", HAPPENED)
      .lte("scheduled_at", new Date(now - 30 * 60_000).toISOString()).order("scheduled_at", { ascending: false }).limit(5000),
  ])
  const lastBy = new Map<string, string>()
  for (const r of recent ?? []) if (r.client_id && r.scheduled_at && !lastBy.has(r.client_id)) lastBy.set(r.client_id, r.scheduled_at)

  return {
    period: `the last ${days} days and the next ${days} days`,
    check_ins: (checkIns ?? []).map((k) => ({
      client: (k.clients as { name: string } | null)?.name ?? null,
      when: when(k.scheduled_at, s.timezone),
      // Past check-ins still marked upcoming are waiting for the coach's review.
      status: k.status === "upcoming" && k.scheduled_at && new Date(k.scheduled_at).getTime() < now - 30 * 60_000 ? "to_review" : k.status,
      notes: k.notes,
    })),
    active_clients_not_checked_in: (active ?? [])
      .filter((c) => {
        const last = lastBy.get(c.id)
        return !last || new Date(last).getTime() < now - days * DAY
      })
      .map((c) => {
        const last = lastBy.get(c.id)
        return { client: c.name, last_check_in: last ? when(last, s.timezone, false) : "never", days_since: last ? daysAgo(last, now) : null }
      }),
  }
}

// ---- calendar ----

export async function listUpcoming(s: McpScope, days: number) {
  const now = new Date()
  const { data } = await s.supabase.from("events").select("title, kind, starts_at, ends_at, location, meet_url, clients(name)")
    .eq("workspace_id", s.wsId).neq("status", "cancelled").gte("starts_at", now.toISOString())
    .lte("starts_at", new Date(now.getTime() + days * DAY).toISOString()).order("starts_at").limit(300)
  return {
    period: `the next ${days} days`,
    sessions: (data ?? []).map((e) => ({
      title: e.title, kind: e.kind, client: (e.clients as { name: string } | null)?.name ?? null,
      when: when(e.starts_at, s.timezone), location: e.location, meet_link: e.meet_url,
    })),
  }
}

// ---- billing ----

/** The first moment of a calendar month in the coach's timezone, as a UTC instant. */
function monthStart(year: number, month: number, tz: string) {
  const guess = Date.UTC(year, month - 1, 1)
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(new Date(guess)).map((p) => [p.type, p.value]))
  const shown = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute)
  return new Date(guess - (shown - guess))
}

export async function billingSummary(s: McpScope, month?: string) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: s.timezone, year: "numeric", month: "2-digit" }).format(new Date())
  const [y, m] = (month ?? today).split("-").map(Number)
  const from = monthStart(y, m, s.timezone), to = monthStart(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, s.timezone)
  const label = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)))

  const [{ data: paid }, { data: owed }] = await Promise.all([
    s.supabase.from("invoices").select("description, amount_pence, currency, paid_at, clients(name)").eq("workspace_id", s.wsId)
      .eq("status", "paid").gte("paid_at", from.toISOString()).lt("paid_at", to.toISOString()).order("paid_at"),
    s.supabase.from("invoices").select("description, amount_pence, currency, status, due_on, created_at, clients(name)").eq("workspace_id", s.wsId)
      .in("status", ["open", "failed"]).order("created_at"),
  ])
  const sum = (rows: { amount_pence: number }[]) => rows.reduce((t, r) => t + r.amount_pence, 0)
  const name = (r: { clients: unknown }) => (r.clients as { name: string } | null)?.name ?? null
  const paidRows = paid ?? [], owedRows = owed ?? []
  return {
    month: label,
    collected: formatMoney(sum(paidRows), s.currency),
    paying_clients: new Set(paidRows.map(name).filter(Boolean)).size,
    payments: paidRows.map((r) => ({ client: name(r), description: r.description, amount: formatMoney(r.amount_pence, r.currency), paid: when(r.paid_at, s.timezone, false) })),
    outstanding_total: formatMoney(sum(owedRows), s.currency),
    outstanding: owedRows.map((r) => ({
      client: name(r), description: r.description, amount: formatMoney(r.amount_pence, r.currency),
      status: r.status === "failed" ? "payment failed" : "unpaid", due: when(r.due_on, s.timezone, false), requested: when(r.created_at, s.timezone, false),
    })),
    note: "Payouts to the coach's bank are handled in their own Stripe account and aren't visible here.",
  }
}

// ---- programs ----

export async function listPrograms(s: McpScope) {
  const [{ data: programs }, { data: assigned }] = await Promise.all([
    s.supabase.from("programs").select("id, name, weeks, is_template, description, program_days(name, position, session)")
      .eq("workspace_id", s.wsId).is("archived_at", null).order("name").limit(300),
    s.supabase.from("client_programs").select("program_id, clients(name)").eq("workspace_id", s.wsId).eq("is_current", true),
  ])
  const on = new Map<string, string[]>()
  for (const a of assigned ?? []) {
    const n = (a.clients as { name: string } | null)?.name
    if (n) on.set(a.program_id, [...(on.get(a.program_id) ?? []), n])
  }
  return {
    programs: (programs ?? []).map((p) => ({
      id: p.id, name: p.name, weeks: p.weeks, template: p.is_template, description: p.description,
      days: [...(p.program_days ?? [])].sort((a, b) => a.position - b.position).map((d) => (d.session ? `${d.name} (${SPORTS[toSession(d.session).sport].toLowerCase()})` : d.name)),
      current_clients: on.get(p.id) ?? [],
    })),
  }
}

export async function getProgram(s: McpScope, args: { program?: string; client?: string }) {
  if (args.client) {
    const found = await findClient(s, args.client)
    if ("error" in found) return found
    const { data } = await s.supabase.from("client_programs").select("program_id").eq("workspace_id", s.wsId)
      .eq("client_id", found.client.id).eq("is_current", true).maybeSingle()
    if (!data) return { error: `${found.client.name} isn’t on a training plan at the moment.` }
    return { client: found.client.name, ...(await programInFull(s, data.program_id)) }
  }
  if (args.program) {
    const q = args.program.trim()
    let req = s.supabase.from("programs").select("id, name").eq("workspace_id", s.wsId).is("archived_at", null)
    req = UUID.test(q) ? req.eq("id", q) : req.ilike("name", like(q))
    const { data } = await req.order("name").limit(10)
    const rows = data ?? []
    const exact = rows.filter((r) => r.name.toLowerCase() === q.toLowerCase())
    const pick = exact.length === 1 ? exact[0] : rows.length === 1 ? rows[0] : null
    if (!pick) return { error: rows.length ? `More than one training plan matches “${q}”: ${rows.map((r) => r.name).join(", ")}. Ask which one.` : `No training plan matches “${q}”.` }
    return programInFull(s, pick.id)
  }
  return { error: "Say which training plan, or which client’s current one." }
}

async function programInFull(s: McpScope, programId: string) {
  const { data: p } = await s.supabase.from("programs")
    .select("id, name, weeks, description, is_template, program_days(name, position, session, program_exercises(name, sets, reps, load, rest, notes, position))")
    .eq("workspace_id", s.wsId).eq("id", programId).single()
  if (!p) return { error: "Training plan not found." }
  return {
    id: p.id, name: p.name, weeks: p.weeks, description: p.description, template: p.is_template,
    days: [...(p.program_days ?? [])].sort((a, b) => a.position - b.position).map((d) => ({
      name: d.name,
      ...(d.session ? { session: toSession(d.session) } : { exercises: [...(d.program_exercises ?? [])].sort((a, b) => a.position - b.position)
        .map((e) => ({ name: e.name, sets: e.sets, reps: e.reps, load: e.load || null, rest: e.rest || null, notes: e.notes || null })) }),
    })),
  }
}

// ---- nutrition ----

const readable = (items: unknown) =>
  toItems(items).map((i) => ({ name: i.name, dose: i.dose || "Not set", how_often: labelIn(OFTEN, i.often), when: labelIn(WHEN, i.when), note: i.note || undefined }))

export async function listNutritionPlans(s: McpScope) {
  const [{ data: plans }, { data: assigned }] = await Promise.all([
    s.supabase.from("nutrition_plans").select("id, name, calories, protein_g, carbs_g, fat_g, notes, extras, supplements, is_template")
      .eq("workspace_id", s.wsId).is("archived_at", null).order("name").limit(300),
    s.supabase.from("client_nutrition").select("nutrition_plan_id, clients(name)").eq("workspace_id", s.wsId).eq("is_current", true),
  ])
  const on = new Map<string, string[]>()
  for (const a of assigned ?? []) {
    const n = (a.clients as { name: string } | null)?.name
    if (n) on.set(a.nutrition_plan_id, [...(on.get(a.nutrition_plan_id) ?? []), n])
  }
  return { nutrition_plans: (plans ?? []).map((p) => ({ ...p, supplements: readable(p.supplements), template: p.is_template, is_template: undefined, current_clients: on.get(p.id) ?? [] })) }
}
