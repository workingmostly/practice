import "server-only"
import { z } from "zod"
import { getScope } from "@/lib/dal"
import { toOffers } from "@/lib/offers"
import { Extras, trimExtras } from "@/lib/plan-extras"
import { BLANK, BLANK_SESSION, isStarter, starterDays } from "@/lib/starter-programs"
import { Items } from "@/lib/supplements"

// Making a plan, the same way from the website and the iPhone app.

type Made = { id: string; error?: undefined } | { error: string }

/** A new training plan: from one of the coach's templates (copied), one of Practice's, or blank. */
export async function newProgram({ name, weeks, starter, template, isTemplate = false }: { name: string; weeks: number | null; starter: string; template: string | null; isTemplate?: boolean }): Promise<Made> {
  const { supabase, wsId, workspace } = await getScope()
  if (template) {
    const { data: id, error } = await supabase.rpc("duplicate_program", { p_program: template, p_name: name.slice(0, 120) })
    if (error || !id) return { error: "Couldn't copy that template." }
    await supabase.from("programs").update({ is_template: false, ...(weeks ? { weeks } : {}) }).eq("id", id)
    return { id }
  }
  const { data, error } = await supabase
    .from("programs")
    .insert({ workspace_id: wsId, name: name.slice(0, 120), weeks, is_template: isTemplate })
    .select("id")
    .single()
  if (error || !data) return { error: "Couldn't create the plan. Try again." }
  const days = starterDays(starter !== BLANK && isStarter(starter) ? starter : toOffers(workspace.coaches).includes("strength") ? BLANK : BLANK_SESSION)
  await supabase.rpc("save_program_days", { p_program: data.id, p_days: days })
  return { id: data.id }
}

const blank = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null)
const int = (v: FormDataEntryValue | null) => {
  const s = blank(v)
  return s === null ? null : Number.parseInt(s, 10)
}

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

export function readPlan(form: FormData) {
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

/** A new nutrition plan, from the plan builder's form. */
export async function newNutritionPlan(form: FormData): Promise<Made> {
  const parsed = readPlan(form)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { supabase, wsId } = await getScope()
  const { data, error } = await supabase.from("nutrition_plans").insert({ ...parsed.data, workspace_id: wsId }).select("id").single()
  return error || !data ? { error: "Couldn't create the plan. Please try again." } : { id: data.id }
}
