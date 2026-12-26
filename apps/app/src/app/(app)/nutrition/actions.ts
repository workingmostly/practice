"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { getScope } from "@/lib/dal"
import { givePlan, type Given } from "@/lib/data/give-plan"
import { Extras, trimExtras } from "@/lib/plan-extras"
import { Items, type OnNewPlan } from "@/lib/supplements"

export type FormState = { error?: string; ok?: boolean } | null

const blank = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null)
const int = (v: FormDataEntryValue | null) => {
  const s = blank(v)
  return s === null ? null : Number.parseInt(s, 10)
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
  // Only sent when the coach has added something, or changed what they had.
  extras: Extras.transform(trimExtras).optional(),
  supplements: Items.optional(),
})

function readJson(v: FormDataEntryValue | null) {
  if (typeof v !== "string" || !v) return undefined
  try { return JSON.parse(v) } catch { return null }
}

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
    extras: readJson(form.get("extras")),
    supplements: readJson(form.get("supplements")),
  })
}

export async function createPlan(_: FormState, form: FormData): Promise<FormState> {
  const parsed = readPlan(form)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { supabase, wsId } = await getScope()
  const { data, error } = await supabase.from("nutrition_plans").insert({ ...parsed.data, workspace_id: wsId }).select("id").single()
  if (error || !data) return { error: "Couldn't create the plan. Please try again." }
  revalidatePath("/nutrition")
  redirect(`/nutrition/${data.id}`)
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
    fat_g: src.fat_g, link_url: src.link_url, notes: src.notes, extras: src.extras, supplements: src.supplements, name: `${src.name} (copy)`.slice(0, 120), is_template: false }).select("id").single()
  revalidatePath("/nutrition")
  redirect(`/nutrition/${data?.id ?? ""}`)
}

export async function deletePlan(id: string) {
  const { supabase, wsId } = await getScope()
  await supabase.from("nutrition_plans").delete().eq("id", id).eq("workspace_id", wsId)
  revalidatePath("/", "layout")
  redirect("/nutrition")
}

/** Gives clients a plan, or asks first if some of them already take supplements. */
export async function assignPlanTo(planId: string, clientIds: string[], choice?: OnNewPlan): Promise<Given> {
  const ids = clientIds.slice(0, 500)
  if (!ids.length) return {}
  const res = await givePlan(await getScope(), planId, ids, choice)
  if (!res.ask) revalidatePath("/", "layout")
  return res
}

export async function unassignPlan(planId: string, clientId: string) {
  const { supabase, wsId } = await getScope()
  await supabase.from("client_nutrition").update({ is_current: false, ends_on: new Date().toISOString().slice(0, 10) })
    .eq("workspace_id", wsId).eq("nutrition_plan_id", planId).eq("client_id", clientId).eq("is_current", true)
  revalidatePath("/", "layout")
}
