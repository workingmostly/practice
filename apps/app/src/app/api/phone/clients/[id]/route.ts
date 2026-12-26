import { saveNotes, setStatus, updateClient } from "@/app/(app)/clients/actions"
import { getClientDetail } from "@/lib/data/clients"
import { formatDay, formatWhen } from "@/lib/format"
import { bodyOf, check, forPhone, idOf, mergeNotes, nextSeat, notFound, sendPlan, toForm, unknownChange, waysToReach } from "@/lib/phone"
import { targetsText } from "@/lib/phone-nutrition"
import { STATUSES } from "@/lib/clients"
import { getScope } from "@/lib/dal"

type Ctx = RouteContext<"/api/phone/clients/[id]">

export const GET = forPhone<Ctx>(async (_, ctx) => {
  const [d, seat] = await Promise.all([getClientDetail(await idOf(ctx, "client")), nextSeat()])
  if (!d) throw notFound("client")
  const c = d.client, now = new Date()
  const program = d.programHistory.find((p) => p.is_current)
  const plan = d.nutritionHistory.find((p) => p.is_current)?.nutrition_plans
  const waiver = d.waiver.latest
  return {
    id: c.id, name: c.name, avatarUrl: c.avatar_url, status: c.status, goals: c.goals, notes: c.notes ?? "", seat,
    email: c.email, phone: c.phone, preferredContact: c.preferred_contact, handle: c.contact_handle, reach: waysToReach(c),
    upcoming: d.events.map((e) => ({ id: e.id, title: e.title, kind: e.kind, source: "practice", when: e.when, location: e.location, meetUrl: e.meet_url })),
    program: program?.programs ? { id: program.programs.id, name: program.programs.name, detail: program.programs.weeks ? `${program.programs.weeks} weeks` : null, link: program.link, send: sendPlan(c, "training", program.link) } : null,
    nutrition: plan ? { id: plan.id, name: plan.name, detail: targetsText(plan), link: d.nutritionLink, send: sendPlan(c, "nutrition", d.nutritionLink) } : null,
    workouts: d.workouts.slice(0, 10).map((w) => ({
      id: w.id, day: w.day, when: formatWhen(w.finishedAt, d.timezone, now), minutes: w.minutes, sets: w.sets, volume: w.volume,
      exercises: w.exercises, note: w.session?.note || null,
    })),
    checkIns: d.checkIns.slice(0, 10).map((k) => ({ id: k.id, status: k.status, when: k.scheduled_at ? formatWhen(k.scheduled_at, d.timezone, now) : "Unscheduled", preview: k.notes?.replace(/\s+/g, " ").trim().slice(0, 120) || null })),
    payments: d.invoices.slice(0, 10).map((i) => ({ id: i.id, description: i.description, amount: i.amount_pence, currency: i.currency, status: i.status, transferSent: i.transferSent, when: formatDay(i.created_at, d.timezone) })),
    /** Only once they've signed: who to ring, and whether an answer needs talking through. */
    waiver: waiver ? { review: waiver.needs_review, emergencyName: waiver.emergency_name, emergencyPhone: waiver.emergency_phone } : null,
  }
})

export const PATCH = forPhone<Ctx>(async (req, ctx) => {
  const id = await idOf(ctx, "client")
  const b = await bodyOf(req)
  const { supabase, wsId } = await getScope()
  const { data: c, error } = await supabase.from("clients").select("*").eq("id", id).eq("workspace_id", wsId).maybeSingle()
  if (error) throw error
  if (!c) throw notFound("client")
  if (typeof b.notes === "string") return void (await saveNotes(id, mergeNotes(c.notes, b.was, b.notes)))
  const status = STATUSES.find((s) => s.value === b.status)?.value
  if (status) return void check(await setStatus(id, status))
  if (b.status !== undefined) throw unknownChange()

  // Their details. Everything the app doesn't show stays as it was.
  check(await updateClient(id, null, toForm({
    status: c.status, goals: c.goals, notes: c.notes, training_app: c.training_app, nutrition_app: c.nutrition_app, started_on: c.started_on,
    name: b.name, email: b.email, phone: b.phone, preferred_contact: b.preferredContact, contact_handle: b.handle,
  })))
})
