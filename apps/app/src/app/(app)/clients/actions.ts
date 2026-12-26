"use server"

import { zonedParts } from "@/lib/format"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { deleteClientPhoto, findGravatar, storeClientPhoto } from "@/lib/client-photos"
import { givePlan, type Given } from "@/lib/data/give-plan"
import type { OnNewPlan } from "@/lib/supplements"
import { getScope } from "@/lib/dal"
import { MAX_GOAL_LENGTH, MAX_GOALS } from "@/lib/clients"
import type { PlanGate } from "@/lib/plan"
import { checkPlan, clientsChanged, isPlanLimit } from "@/lib/practice-billing"
import { MAX_IMPORT, sameAs, type FoundClient } from "@/lib/switching/read-clients"

/** `gate`: the plan needs a card, or a yes, first. `monthly`: what the plan now costs, when this changed it. */
export type FormState = { error?: string; ok?: boolean; id?: string; gate?: PlanGate; monthly?: number | null } | null

const blank = (v: FormDataEntryValue | null) => {
  const s = typeof v === "string" ? v.trim() : ""
  return s === "" ? null : s
}

const ClientInput = z.object({
  name: z.string().min(1, "Add the client's name.").max(120),
  email: z.email("That email doesn't look right.").nullable(),
  phone: z.string().max(40).nullable(),
  status: z.enum(["active", "paused", "lead", "archived"]),
  goals: z.array(z.string().trim().min(1).max(MAX_GOAL_LENGTH, "Keep each goal short.")).max(MAX_GOALS, `Up to ${MAX_GOALS} goals.`),
  notes: z.string().max(20000).nullable(),
  training_app: z.string().max(40).nullable(),
  nutrition_app: z.string().max(40).nullable(),
  preferred_contact: z.enum(["whatsapp", "email", "phone", "sms", "instagram"]).nullable(),
  contact_handle: z.string().max(120).nullable(),
  started_on: z.iso.date().nullable(),
})

function readClient(form: FormData) {
  return ClientInput.safeParse({
    name: blank(form.get("name")) ?? "",
    email: blank(form.get("email")),
    phone: blank(form.get("phone")),
    status: blank(form.get("status")) ?? "active",
    goals: [...new Set(form.getAll("goals").map((g) => String(g).trim()).filter(Boolean))],
    notes: blank(form.get("notes")),
    training_app: blank(form.get("training_app")),
    nutrition_app: blank(form.get("nutrition_app")),
    preferred_contact: blank(form.get("preferred_contact")),
    contact_handle: blank(form.get("contact_handle")),
    started_on: blank(form.get("started_on")),
  })
}

export async function addClient(_: FormState, form: FormData): Promise<FormState> {
  const parsed = readClient(form)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { supabase, wsId, workspace } = await getScope()
  const adding = parsed.data.status === "active" ? 1 : 0
  const gate = await checkPlan(supabase, wsId, adding)
  if (gate) return { gate }
  const photo = form.get("photo")
  const avatar_url = photo instanceof File ? await storeClientPhoto(supabase, wsId, photo) : null
  if (photo instanceof File && !avatar_url) return { error: PHOTO_ERROR }
  const { data, error } = await supabase
    .from("clients")
    .insert({ ...parsed.data, avatar_url, workspace_id: wsId, started_on: parsed.data.started_on ?? todayIn(workspace.timezone) })
    .select("id")
    .single()
  if (error) await deleteClientPhoto(wsId, avatar_url)
  if (isPlanLimit(error)) return { gate: (await checkPlan(supabase, wsId, adding)) ?? undefined, error: "Please try again." }
  if (error || !data) return { error: "Couldn't add the client. Please try again." }

  const programId = blank(form.get("program_id"))
  const planId = blank(form.get("nutrition_plan_id"))
  if (programId) await supabase.from("client_programs").insert({ workspace_id: wsId, client_id: data.id, program_id: programId })
  if (planId) await supabase.from("client_nutrition").insert({ workspace_id: wsId, client_id: data.id, nutrition_plan_id: planId })

  const monthly = await clientsChanged(supabase, wsId)
  revalidatePath("/", "layout")
  return { ok: true, id: data.id, monthly }
}

export async function updateClient(id: string, _: FormState, form: FormData): Promise<FormState> {
  const parsed = readClient(form)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { supabase, wsId } = await getScope()
  const gate = await gateStatus(id, parsed.data.status)
  if (gate) return { gate }
  const { error } = await supabase.from("clients").update(parsed.data).eq("id", id).eq("workspace_id", wsId)
  if (error) return { error: "Couldn't save. Please try again." }
  const photo = form.get("photo")
  if (photo instanceof File || form.get("remove_photo")) {
    const res = await changePhoto(id, photo instanceof File ? photo : null)
    if (res.error) return res
  }
  const monthly = await clientsChanged(supabase, wsId)
  revalidatePath("/", "layout")
  return { ok: true, id, monthly }
}

const PHOTO_ERROR = "Couldn't save the photo. Please try another."

/** Swaps a client's photo, or takes it away, and deletes the old one. */
async function changePhoto(id: string, file: File | null): Promise<{ error?: string }> {
  const { supabase, wsId } = await getScope()
  const { data: before } = await supabase.from("clients").select("avatar_url").eq("id", id).eq("workspace_id", wsId).maybeSingle()
  if (!before) return { error: PHOTO_ERROR }
  const url = file ? await storeClientPhoto(supabase, wsId, file) : null
  if (file && !url) return { error: PHOTO_ERROR }
  const { error } = await supabase.from("clients").update({ avatar_url: url }).eq("id", id).eq("workspace_id", wsId)
  await deleteClientPhoto(wsId, error ? url : before.avatar_url)
  return error ? { error: PHOTO_ERROR } : {}
}

/** From the photo itself, on a client's profile. */
export async function setClientPhoto(id: string, form: FormData): Promise<{ error?: string }> {
  const file = form.get("photo")
  if (!(file instanceof File)) return { error: PHOTO_ERROR }
  const res = await changePhoto(id, file)
  if (!res.error) revalidatePath("/", "layout")
  return res
}

/** Looks for a photo on Gravatar, only when the coach asks. Nothing's saved until they save the client. */
export async function findClientPhoto(email: string): Promise<{ photo?: string; error?: string }> {
  await getScope()
  if (!z.email().safeParse(email.trim()).success) return { error: "Add their email first." }
  const res = await findGravatar(email)
  if (res.photo) return { photo: res.photo }
  return { error: res.error === "none" ? "There's no photo on Gravatar for that email." : "Couldn't reach Gravatar. Please try again." }
}

/** Whether moving this client to `status` takes the practice past what its plan covers. */
async function gateStatus(id: string, status: string) {
  if (status !== "active") return null
  const { supabase, wsId } = await getScope()
  const { data } = await supabase.from("clients").select("status").eq("id", id).eq("workspace_id", wsId).maybeSingle()
  return data && data.status !== "active" ? checkPlan(supabase, wsId, 1) : null
}

export async function saveNotes(id: string, notes: string) {
  const { supabase, wsId } = await getScope()
  const { error } = await supabase.from("clients").update({ notes: notes.slice(0, 20000) || null }).eq("id", id).eq("workspace_id", wsId)
  if (error) throw new Error("Couldn't save the notes.")
  revalidatePath("/clients")
}

export async function setStatus(id: string, status: "active" | "paused" | "lead" | "archived"): Promise<NonNullable<FormState>> {
  const { supabase, wsId } = await getScope()
  const gate = await gateStatus(id, status)
  if (gate) return { gate }
  const { error } = await supabase.from("clients").update({ status }).eq("id", id).eq("workspace_id", wsId)
  if (error) return { error: "Couldn't change the client. Please try again." }
  const monthly = await clientsChanged(supabase, wsId)
  revalidatePath("/", "layout")
  return { ok: true, monthly }
}

export async function deleteClient(id: string): Promise<{ monthly: number | null }> {
  const { supabase, wsId } = await getScope()
  const { data } = await supabase.from("clients").delete().eq("id", id).eq("workspace_id", wsId).select("avatar_url").maybeSingle()
  await deleteClientPhoto(wsId, data?.avatar_url)
  const monthly = await clientsChanged(supabase, wsId)
  revalidatePath("/", "layout")
  return { monthly }
}

/** Makes a program the client's current one, ending the previous one today. */
export async function assignProgram(clientId: string, programId: string | null) {
  const { supabase, wsId } = await getScope()
  const today = new Date().toISOString().slice(0, 10)
  await supabase.from("client_programs").update({ is_current: false, ends_on: today })
    .eq("workspace_id", wsId).eq("client_id", clientId).eq("is_current", true)
  if (programId) await supabase.from("client_programs").insert({ workspace_id: wsId, client_id: clientId, program_id: programId })
  revalidatePath("/", "layout")
}

/** The same for a nutrition plan, unless it has supplements and so do they: then it asks what to do first. */
export async function assignNutrition(clientId: string, planId: string | null, choice?: OnNewPlan): Promise<Given> {
  const scope = await getScope()
  if (planId) {
    const res = await givePlan(scope, planId, [clientId], choice)
    if (!res.ask) revalidatePath("/", "layout")
    return res
  }
  await scope.supabase.from("client_nutrition").update({ is_current: false, ends_on: new Date().toISOString().slice(0, 10) })
    .eq("workspace_id", scope.wsId).eq("client_id", clientId).eq("is_current", true)
  revalidatePath("/", "layout")
  return {}
}

const Imported = z.array(z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().nullable().catch(null),
  phone: z.string().max(40).nullable(),
  goals: z.array(z.string().trim().min(1).max(MAX_GOAL_LENGTH)).max(MAX_GOALS),
  status: z.enum(["active", "paused", "lead", "archived"]),
  started_on: z.iso.date().nullable(),
  notes: z.string().max(20000).nullable(),
})).min(1).max(MAX_IMPORT)

/**
 * Adds the clients a coach has checked over (see lib/switching for how they're read). Anyone they already
 * have, by email or by name, is left alone. `confirmed`: they've agreed to the new price.
 */
export async function importClients(list: FoundClient[], confirmed = false): Promise<{ added: number; already: number; error?: string; gate?: PlanGate; monthly?: number | null }> {
  const parsed = Imported.safeParse(list)
  if (!parsed.success) return { added: 0, already: 0, error: "Couldn't import those. Please check them and try again." }
  const { supabase, wsId } = await getScope()
  const have = new Set<string>(), names = new Set<string>()
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("clients").select("name, email").eq("workspace_id", wsId).order("id").range(from, from + 999)
    if (error) return { added: 0, already: 0, error: "Couldn't import those. Please try again." }
    for (const c of data) { have.add(sameAs(c)); names.add(sameAs({ name: c.name, email: null })) }
    if (data.length < 1000) break
  }
  // By name too when only one of the two has an email: it's probably the same person.
  const fresh = parsed.data.filter((c) => {
    const byName = sameAs({ name: c.name, email: null })
    return !have.has(sameAs(c)) && !have.has(byName) && (c.email || !names.has(byName))
  })
  const already = parsed.data.length - fresh.length
  if (!fresh.length) return { added: 0, already }
  const adding = fresh.filter((c) => c.status === "active").length
  const gate = await checkPlan(supabase, wsId, adding, confirmed)
  if (gate) return { added: 0, already, gate }
  // The way we'd best reach them, from what came across.
  const rows = fresh.map((c) => ({ ...c, workspace_id: wsId, preferred_contact: c.phone ? "whatsapp" : c.email ? "email" : null }))
  const { error } = await supabase.from("clients").insert(rows)
  if (isPlanLimit(error)) return { added: 0, already, gate: (await checkPlan(supabase, wsId, adding)) ?? undefined, error: "Please try again." }
  if (error) return { added: 0, already, error: "Couldn't import those. Please try again." }
  const monthly = await clientsChanged(supabase, wsId)
  revalidatePath("/", "layout")
  return { added: fresh.length, already, monthly }
}

/** Today's date (YYYY-MM-DD) in the practice's time zone. */
function todayIn(timeZone: string) {
  const p = zonedParts(new Date(), timeZone)
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`
}
