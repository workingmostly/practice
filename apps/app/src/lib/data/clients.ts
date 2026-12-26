import "server-only"
import { checkInStatus } from "@/lib/data/check-ins"
import { getScope } from "@/lib/dal"
import { freshGuide } from "@/lib/guides"
import type { Nutrients } from "@/lib/nutrients"
import { env } from "@/lib/env"
import { toOffers } from "@/lib/offers"
import { formatWhen } from "@/lib/format"
import { toReminder } from "@/lib/reminders"
import { toItems } from "@/lib/supplements"
import type { Tables } from "@/lib/supabase/types"
import { waiverState, type Answer, type Health, type WaiverState } from "@/lib/waivers"
import { toPastWorkout } from "@/lib/workout-history"

export type ClientRow = {
  id: string
  name: string
  avatarUrl: string | null
  email: string | null
  status: string
  goals: string[]
  trainingApp: string | null
  nutritionApp: string | null
  preferredContact: string | null
  contactHandle: string | null
  phone: string | null
  program: { id: string; name: string } | null
  nutrition: { id: string; name: string; calories: number | null; protein: number | null } | null
  nextSession: { at: string; label: string } | null
  createdAt: string
  /** Null until the practice has set up a waiver. */
  waiver: WaiverState | null
}

type Joined = Tables<"clients"> & {
  client_programs: { is_current: boolean; programs: Pick<Tables<"programs">, "id" | "name"> | null }[]
  client_nutrition: { is_current: boolean; nutrition_plans: Pick<Tables<"nutrition_plans">, "id" | "name" | "calories" | "protein_g"> | null }[]
}

/** Every client in the workspace, with their current program, nutrition and next session. Null when it couldn't load, so that never looks like having no clients. */
export async function listClients(): Promise<ClientRow[] | null> {
  const { supabase, wsId, workspace } = await getScope()
  const now = new Date()
  const [{ data: clients, error }, { data: events }, { data: waiver }, { data: signed }] = await Promise.all([
    supabase
      .from("clients")
      .select("*, client_programs(is_current, programs(id, name)), client_nutrition(is_current, nutrition_plans(id, name, calories, protein_g))")
      .eq("workspace_id", wsId)
      .order("name"),
    supabase
      .from("events")
      .select("client_id, starts_at")
      .eq("workspace_id", wsId)
      .not("client_id", "is", null)
      .neq("status", "cancelled")
      .gte("starts_at", now.toISOString())
      .order("starts_at")
      .limit(1000),
    supabase.from("waivers").select("workspace_id").eq("workspace_id", wsId).maybeSingle(),
    supabase.from("signed_waivers").select("client_id, signed_at, needs_review").eq("workspace_id", wsId).order("signed_at", { ascending: false }).limit(1000),
  ])

  if (error) {
    console.error("listClients", error.message)
    return null
  }

  const latest = new Map<string, { signed_at: string; needs_review: boolean }>()
  for (const s of signed ?? []) if (!latest.has(s.client_id)) latest.set(s.client_id, s)
  const next = new Map<string, string>()
  for (const e of events ?? []) if (e.client_id && !next.has(e.client_id)) next.set(e.client_id, e.starts_at)

  return ((clients ?? []) as unknown as Joined[]).map((c) => {
    const program = c.client_programs.find((p) => p.is_current)?.programs ?? null
    const plan = c.client_nutrition.find((n) => n.is_current)?.nutrition_plans ?? null
    const at = next.get(c.id)
    return {
      id: c.id,
      name: c.name,
      avatarUrl: c.avatar_url,
      email: c.email,
      status: c.status,
      goals: c.goals,
      trainingApp: c.training_app,
      nutritionApp: c.nutrition_app,
      preferredContact: c.preferred_contact,
      contactHandle: c.contact_handle,
      phone: c.phone,
      program: program ? { id: program.id, name: program.name } : null,
      nutrition: plan ? { id: plan.id, name: plan.name, calories: plan.calories, protein: plan.protein_g } : null,
      nextSession: at ? { at, label: formatWhen(at, workspace.timezone, now) } : null,
      createdAt: c.created_at,
      waiver: waiver ? waiverState(latest.get(c.id), now) : null,
    }
  })
}

/** Their own list if they have one, or what's in their plan. */
function whatTheyTake(own: unknown, plan: unknown) {
  const items = toItems(plan)
  return { items: own ? toItems(own) : items, inPlan: items.length > 0, adjusted: Boolean(own) && items.length > 0 }
}

/** Programs and nutrition plans to pick from when assigning. */
export async function listAssignables() {
  const { supabase, wsId } = await getScope()
  const [{ data: programs }, { data: plans }] = await Promise.all([
    supabase.from("programs").select("id, name").eq("workspace_id", wsId).is("archived_at", null).order("name"),
    supabase.from("nutrition_plans").select("id, name").eq("workspace_id", wsId).is("archived_at", null).order("name"),
  ])
  return { programs: programs ?? [], plans: plans ?? [] }
}

/** Everything the profile panel shows for one client. */
export async function getClientDetail(id: string) {
  const { supabase, wsId, workspace } = await getScope()
  const now = new Date()
  // One round trip for everything: the client lookup runs alongside the rest rather than before it.
  // The other queries are still limited to this workspace by Row Level Security.
  const [{ data: client }, programs, nutrition, checkIns, invoices, subscriptions, events, shares, folderShares, foods, feelings, waiver, signed, workouts, supplements, assignables] = await Promise.all([
    supabase.from("clients").select("*").eq("workspace_id", wsId).eq("id", id).maybeSingle(),
    supabase.from("client_programs").select("id, starts_on, ends_on, is_current, share_token, programs(id, name, weeks, program_days(id))")
      .eq("client_id", id).order("starts_on", { ascending: false }).limit(10),
    supabase.from("client_nutrition").select("id, starts_on, ends_on, is_current, nutrition_plans(*)")
      .eq("client_id", id).order("starts_on", { ascending: false }).limit(10),
    supabase.from("check_ins").select("id, scheduled_at, status, notes, transcript_source")
      .eq("client_id", id).order("scheduled_at", { ascending: false, nullsFirst: false }).limit(20),
    supabase.from("invoices").select("*")
      .eq("client_id", id).order("created_at", { ascending: false }).limit(20),
    supabase.from("subscriptions").select("id, description, amount_pence, currency, billing_interval, method, status, next_due_on")
      .eq("client_id", id).neq("status", "cancelled").order("created_at", { ascending: false }),
    supabase.from("events").select("id, title, kind, starts_at, meet_url, location")
      .eq("client_id", id).neq("status", "cancelled").gte("starts_at", now.toISOString()).order("starts_at").limit(5),
    supabase.from("content_shares").select("shared_at, content_items(id, title, url, provider, description, thumbnail_url)")
      .eq("client_id", id).order("shared_at", { ascending: false }).limit(20),
    supabase.from("content_folder_shares").select("shared_at, content_folders(id, name)")
      .eq("client_id", id).order("shared_at", { ascending: false }).limit(20),
    // Two weeks of what they've logged from their nutrition link.
    supabase.from("nutrition_logs").select("*")
      .eq("client_id", id).gte("day", new Date(now.getTime() - 14 * 86400_000).toISOString().slice(0, 10)).order("created_at").limit(1000),
    supabase.from("nutrition_notes").select("day, meal, hunger, mood, note")
      .eq("client_id", id).gte("day", new Date(now.getTime() - 14 * 86400_000).toISOString().slice(0, 10)),
    supabase.from("waivers").select("workspace_id").eq("workspace_id", wsId).maybeSingle(),
    supabase.from("signed_waivers").select("id, signed_at, signer_name, signed_as, document, health, answers, emergency_name, emergency_phone, needs_review, reviewed_at")
      .eq("client_id", id).order("signed_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("workout_logs").select("id, day_name, started_at, finished_at, logged_by, entries")
      .eq("client_id", id).order("finished_at", { ascending: false }).limit(20),
    supabase.from("client_supplements").select("items, notes, answer, answer_note, answered_at").eq("client_id", id).maybeSingle(),
    listAssignables(),
  ])
  if (!client) return null

  return {
    client,
    timezone: workspace.timezone,
    today: now.toLocaleDateString("en-CA", { timeZone: workspace.timezone }),
    currency: workspace.currency,
    offers: toOffers(workspace.coaches),
    programHistory: (programs.data ?? []).map(({ share_token, ...p }) => ({ ...p, link: `${env.siteUrl}/w/${share_token}` })),
    nutritionHistory: nutrition.data ?? [],
    nutritionLink: `${env.siteUrl}/n/${client.nutrition_token}`,
    foods: (foods.data ?? []).map((f) => ({ ...f, nutrients: f.nutrients as Nutrients | null })),
    feelings: feelings.data ?? [],
    supplements: {
      ...whatTheyTake(supplements.data?.items, nutrition.data?.find((n) => n.is_current)?.nutrition_plans?.supplements), notes: supplements.data?.notes ?? null,
      answer: supplements.data?.answer ?? null, answerNote: supplements.data?.answer_note ?? null, answeredAt: supplements.data?.answered_at ?? null,
    },
    workouts: (workouts.data ?? []).map(toPastWorkout),
    waiver: {
      ready: Boolean(waiver.data),
      link: `${env.siteUrl}/s/${client.waiver_token}`,
      state: waiverState(signed.data, now),
      latest: signed.data ? {
        ...signed.data,
        health: signed.data.health as Health,
        answers: signed.data.answers as unknown as Answer[] | null,
        document: signed.data.document as unknown as { agreement: string; rights: string; party: string; consent: string | null; signature?: string },
      } : null,
    },
    checkIns: (checkIns.data ?? []).map((c) => ({ ...c, status: checkInStatus(c.status, c.scheduled_at) })),
    invoices: (invoices.data ?? []).map((i) => ({
      id: i.id, description: i.description, amount_pence: i.amount_pence, currency: i.currency, status: i.status, created_at: i.created_at,
      transferSent: Boolean(i.transfer_sent_at),
      reminder: toReminder(i, client, { timeZone: workspace.timezone, siteUrl: env.siteUrl, now }),
    })),
    subscriptions: subscriptions.data ?? [],
    events: (events.data ?? []).map((e) => ({ ...e, when: formatWhen(e.starts_at, workspace.timezone, now) })),
    shares: (shares.data ?? []).map((s) => ({ ...s, content_items: s.content_items ? freshGuide(s.content_items, env.siteUrl) : null })),
    folders: (folderShares.data ?? []).flatMap((s) => s.content_folders ?? []),
    allPrograms: assignables.programs,
    allPlans: assignables.plans,
  }
}

export type ClientDetail = NonNullable<Awaited<ReturnType<typeof getClientDetail>>>
