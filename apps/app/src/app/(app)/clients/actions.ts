"use server"

import { zonedParts } from "@/lib/format"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { deleteClientPhoto, findGravatar, storeClientPhoto } from "@/lib/client-photos"
import { getScope } from "@/lib/dal"
import { MAX_GOAL_LENGTH, MAX_GOALS } from "@/lib/clients"
import type { PlanGate } from "@/lib/plan"
import { checkPlan, clientsChanged, isPlanLimit } from "@/lib/practice-billing"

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

/** Makes a program (or nutrition plan) the client's current one, ending the previous one today. */
export async function assignProgram(clientId: string, programId: string | null) {
  const { supabase, wsId } = await getScope()
  const today = new Date().toISOString().slice(0, 10)
  await supabase.from("client_programs").update({ is_current: false, ends_on: today })
    .eq("workspace_id", wsId).eq("client_id", clientId).eq("is_current", true)
  if (programId) await supabase.from("client_programs").insert({ workspace_id: wsId, client_id: clientId, program_id: programId })
  revalidatePath("/", "layout")
}

export async function assignNutrition(clientId: string, planId: string | null) {
  const { supabase, wsId } = await getScope()
  const today = new Date().toISOString().slice(0, 10)
  await supabase.from("client_nutrition").update({ is_current: false, ends_on: today })
    .eq("workspace_id", wsId).eq("client_id", clientId).eq("is_current", true)
  if (planId) await supabase.from("client_nutrition").insert({ workspace_id: wsId, client_id: clientId, nutrition_plan_id: planId })
  revalidatePath("/", "layout")
}

/**
 * Adds clients from a CSV with a header row. Recognises name, email, phone, goals, status and notes columns.
 * `confirmed`: they've agreed to the new price. `asLeads`: bring in active clients as leads, which are free.
 */
export async function importClients(csv: string, opts: { confirmed?: boolean; asLeads?: boolean } = {}): Promise<{ added: number; skipped: number; error?: string; gate?: PlanGate; monthly?: number | null }> {
  const rows = parseCsv(csv.replace(/^\uFEFF/, "")) // spreadsheet exports often start with a byte-order mark
  if (rows.length < 2) return { added: 0, skipped: 0, error: "The file needs a header row and at least one client." }
  const header = rows[0].map((h) => h.trim().toLowerCase())
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h))
  const nameCol = col("name", "full name", "client", "client name")
  const firstCol = col("first name", "first")
  const lastCol = col("last name", "last", "surname")
  const emailCol = col("email", "email address", "e-mail", "client email")
  const phoneCol = col("phone", "mobile", "phone number", "mobile phone", "mobile number", "cell", "telephone")
  const goalCol = col("goals", "goal")
  const statusCol = col("status")
  const notesCol = col("notes", "note", "comments")
  if (nameCol < 0 && firstCol < 0) return { added: 0, skipped: 0, error: "Couldn't find a name column. Add a column called name." }

  const records = []
  let skipped = 0
  for (const r of rows.slice(1).slice(0, 2000)) {
    const name = (nameCol >= 0 ? r[nameCol] : [r[firstCol], lastCol >= 0 ? r[lastCol] : ""].join(" "))?.trim()
    if (!name) { skipped++; continue }
    const email = emailCol >= 0 ? r[emailCol]?.trim() || null : null
    const status = statusCol >= 0 ? r[statusCol]?.trim().toLowerCase() : ""
    records.push({
      name: name.slice(0, 120),
      email: email && z.email().safeParse(email).success ? email : null,
      phone: phoneCol >= 0 ? r[phoneCol]?.trim() || null : null,
      goals: goalCol >= 0 ? [...new Set((r[goalCol] ?? "").split(/[;,|]/).map((g) => g.trim().slice(0, MAX_GOAL_LENGTH)).filter(Boolean))].slice(0, MAX_GOALS) : [],
      status: ["paused", "lead", "archived"].includes(status) ? status : opts.asLeads ? "lead" : "active",
      notes: notesCol >= 0 ? r[notesCol]?.trim().slice(0, 20000) || null : null,
    })
  }
  if (!records.length) return { added: 0, skipped, error: "No rows had a name." }
  const { supabase, wsId } = await getScope()
  const gate = await checkPlan(supabase, wsId, records.filter((r) => r.status === "active").length, opts.confirmed === true)
  if (gate) return { added: 0, skipped, gate }
  const { error } = await supabase.from("clients").insert(records.map((c) => ({ ...c, workspace_id: wsId })))
  if (error) return { added: 0, skipped, error: "Couldn't import the file. Please check it and try again." }
  const monthly = await clientsChanged(supabase, wsId)
  revalidatePath("/", "layout")
  return { added: records.length, skipped, monthly }
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cell = "", quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ",") { row.push(cell); cell = "" }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++
      row.push(cell); cell = ""
      if (row.some((x) => x.trim())) rows.push(row)
      row = []
    } else cell += c
  }
  row.push(cell)
  if (row.some((x) => x.trim())) rows.push(row)
  return rows
}

/** Today's date (YYYY-MM-DD) in the practice's time zone. */
function todayIn(timeZone: string) {
  const p = zonedParts(new Date(), timeZone)
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`
}
