"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { getScope } from "@/lib/dal"

export type FormState = { error?: string; ok?: boolean } | null

const SPLIT = z.enum(["full_body", "upper_lower", "push_pull_legs", "body_part", "hybrid", "running", "custom"])
const blank = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null)
const int = (v: FormDataEntryValue | null) => {
  const s = blank(v)
  return s === null ? null : Number.parseInt(s, 10)
}

/** Starting days for each split, so a new program isn't a blank page. */
const STARTER_DAYS: Record<string, string[]> = {
  full_body: ["Full body A", "Full body B"],
  upper_lower: ["Upper", "Lower"],
  push_pull_legs: ["Push", "Pull", "Legs"],
  body_part: ["Chest and back", "Legs", "Shoulders and arms"],
  hybrid: ["Strength", "Conditioning"],
  running: ["Easy run", "Intervals", "Long run"],
  custom: ["Day 1"],
}

// ---------------------------------------------------------------------------
// Training programs
// ---------------------------------------------------------------------------

export async function createProgram(_: FormState, form: FormData): Promise<FormState> {
  const name = blank(form.get("name"))
  if (!name) return { error: "Give the program a name." }
  const split = SPLIT.safeParse(form.get("split") ?? "custom")
  const weeks = int(form.get("weeks"))
  if (weeks !== null && (Number.isNaN(weeks) || weeks < 1 || weeks > 52)) return { error: "Weeks should be between 1 and 52." }
  const template = blank(form.get("template_id"))
  const { supabase, wsId } = await getScope()

  let id: string
  if (template) {
    const { data, error } = await supabase.rpc("duplicate_program", { p_program: template, p_name: name.slice(0, 120) })
    if (error || !data) return { error: "Couldn't copy that template." }
    id = data
    await supabase.from("programs").update({ is_template: false, ...(weeks ? { weeks } : {}) }).eq("id", id)
  } else {
    const { data, error } = await supabase
      .from("programs")
      .insert({ workspace_id: wsId, name: name.slice(0, 120), split: split.success ? split.data : "custom", weeks, is_template: form.get("is_template") === "on" })
      .select("id")
      .single()
    if (error || !data) return { error: "Couldn't create the program. Please try again." }
    id = data.id
    const days = STARTER_DAYS[split.success ? split.data : "custom"].map((n) => ({ name: n, exercises: [] }))
    await supabase.rpc("save_program_days", { p_program: id, p_days: days })
  }
  revalidatePath("/programs")
  redirect(`/programs/${id}`)
}

const ProgramMeta = z.object({
  name: z.string().trim().min(1, "Give the program a name.").max(120),
  description: z.string().max(2000).nullable(),
  split: SPLIT,
  weeks: z.number().int().min(1).max(52).nullable(),
  is_template: z.boolean(),
})

export type DayInput = { name: string; exercises: { name: string; sets: string; reps: string; load: string; rest: string; notes: string }[] }

/** Saves the program's details and its whole day-by-day plan. */
export async function saveProgram(id: string, meta: z.input<typeof ProgramMeta>, days: DayInput[]): Promise<{ error?: string }> {
  const parsed = ProgramMeta.safeParse(meta)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const bad = days.flatMap((d) => d.exercises).find((e) => e.sets && !/^\d{1,2}$/.test(e.sets.trim()))
  if (bad) return { error: `Sets for "${bad.name || "an exercise"}" should be a number.` }
  const { supabase, wsId } = await getScope()
  const { error } = await supabase.from("programs").update(parsed.data).eq("id", id).eq("workspace_id", wsId)
  if (error) return { error: "Couldn't save. Please try again." }
  const { error: daysError } = await supabase.rpc("save_program_days", { p_program: id, p_days: days.slice(0, 14) })
  if (daysError) return { error: "Couldn't save the days. Please try again." }
  revalidatePath("/programs")
  revalidatePath(`/programs/${id}`)
  return {}
}

export async function duplicateProgram(id: string, asTemplate = false) {
  const { supabase } = await getScope()
  const { data: src } = await supabase.from("programs").select("name").eq("id", id).single()
  const { data, error } = await supabase.rpc("duplicate_program", {
    p_program: id,
    p_name: `${src?.name ?? "Program"}${asTemplate ? " template" : " (copy)"}`.slice(0, 120),
    p_template: asTemplate,
  })
  if (error || !data) throw new Error("Couldn't duplicate the program.")
  revalidatePath("/programs")
  redirect(`/programs/${data}`)
}

export async function archiveProgram(id: string, archived: boolean) {
  const { supabase, wsId } = await getScope()
  await supabase.from("programs").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id).eq("workspace_id", wsId)
  revalidatePath("/programs")
  revalidatePath(`/programs/${id}`)
}

export async function deleteProgram(id: string) {
  const { supabase, wsId } = await getScope()
  await supabase.from("programs").delete().eq("id", id).eq("workspace_id", wsId)
  revalidatePath("/", "layout")
  redirect("/programs")
}

/** Puts these clients on the program, ending whatever program they were on. */
export async function assignProgramTo(programId: string, clientIds: string[]) {
  const { supabase, wsId } = await getScope()
  const today = new Date().toISOString().slice(0, 10)
  const ids = clientIds.slice(0, 500)
  if (!ids.length) return
  await supabase.from("client_programs").update({ is_current: false, ends_on: today })
    .eq("workspace_id", wsId).eq("is_current", true).in("client_id", ids)
  await supabase.from("client_programs").insert(ids.map((client_id) => ({ workspace_id: wsId, client_id, program_id: programId })))
  revalidatePath("/", "layout")
}

export async function unassignProgram(programId: string, clientId: string) {
  const { supabase, wsId } = await getScope()
  await supabase.from("client_programs").update({ is_current: false, ends_on: new Date().toISOString().slice(0, 10) })
    .eq("workspace_id", wsId).eq("program_id", programId).eq("client_id", clientId).eq("is_current", true)
  revalidatePath("/", "layout")
}

// ---------------------------------------------------------------------------
// Nutrition plans
// ---------------------------------------------------------------------------

const Plan = z.object({
  name: z.string().trim().min(1, "Give the plan a name.").max(120),
  calories: z.number().int().min(0).max(10000).nullable(),
  protein_g: z.number().int().min(0).max(1000).nullable(),
  carbs_g: z.number().int().min(0).max(2000).nullable(),
  fat_g: z.number().int().min(0).max(1000).nullable(),
  link_url: z.url({ protocol: /^https?$/, error: "The link should start with https://" }).nullable(),
  notes: z.string().max(5000).nullable(),
  is_template: z.boolean(),
})

function readPlan(form: FormData) {
  return Plan.safeParse({
    name: blank(form.get("name")) ?? "",
    calories: int(form.get("calories")),
    protein_g: int(form.get("protein_g")),
    carbs_g: int(form.get("carbs_g")),
    fat_g: int(form.get("fat_g")),
    link_url: blank(form.get("link_url")),
    notes: blank(form.get("notes")),
    is_template: form.get("is_template") === "on",
  })
}

export async function createPlan(_: FormState, form: FormData): Promise<FormState> {
  const parsed = readPlan(form)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { supabase, wsId } = await getScope()
  const { data, error } = await supabase.from("nutrition_plans").insert({ ...parsed.data, workspace_id: wsId }).select("id").single()
  if (error || !data) return { error: "Couldn't create the plan. Please try again." }
  revalidatePath("/programs/nutrition")
  redirect(`/programs/nutrition/${data.id}`)
}

export async function updatePlan(id: string, _: FormState, form: FormData): Promise<FormState> {
  const parsed = readPlan(form)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { supabase, wsId } = await getScope()
  const { error } = await supabase.from("nutrition_plans").update(parsed.data).eq("id", id).eq("workspace_id", wsId)
  if (error) return { error: "Couldn't save. Please try again." }
  revalidatePath("/", "layout")
  return { ok: true }
}

export async function duplicatePlan(id: string) {
  const { supabase, wsId } = await getScope()
  const { data: src } = await supabase.from("nutrition_plans").select("*").eq("id", id).eq("workspace_id", wsId).single()
  if (!src) throw new Error("Plan not found")
  const { data } = await supabase.from("nutrition_plans").insert({
    workspace_id: src.workspace_id, calories: src.calories, protein_g: src.protein_g, carbs_g: src.carbs_g,
    fat_g: src.fat_g, link_url: src.link_url, notes: src.notes, name: `${src.name} (copy)`.slice(0, 120), is_template: false }).select("id").single()
  revalidatePath("/programs/nutrition")
  redirect(`/programs/nutrition/${data?.id ?? ""}`)
}

export async function deletePlan(id: string) {
  const { supabase, wsId } = await getScope()
  await supabase.from("nutrition_plans").delete().eq("id", id).eq("workspace_id", wsId)
  revalidatePath("/", "layout")
  redirect("/programs/nutrition")
}

export async function assignPlanTo(planId: string, clientIds: string[]) {
  const { supabase, wsId } = await getScope()
  const today = new Date().toISOString().slice(0, 10)
  const ids = clientIds.slice(0, 500)
  if (!ids.length) return
  await supabase.from("client_nutrition").update({ is_current: false, ends_on: today })
    .eq("workspace_id", wsId).eq("is_current", true).in("client_id", ids)
  await supabase.from("client_nutrition").insert(ids.map((client_id) => ({ workspace_id: wsId, client_id, nutrition_plan_id: planId })))
  revalidatePath("/", "layout")
}

export async function unassignPlan(planId: string, clientId: string) {
  const { supabase, wsId } = await getScope()
  await supabase.from("client_nutrition").update({ is_current: false, ends_on: new Date().toISOString().slice(0, 10) })
    .eq("workspace_id", wsId).eq("nutrition_plan_id", planId).eq("client_id", clientId).eq("is_current", true)
  revalidatePath("/", "layout")
}
