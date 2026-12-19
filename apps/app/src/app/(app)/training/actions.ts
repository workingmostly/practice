"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { getScope } from "@/lib/dal"
import { starterDays } from "@/lib/starter-programs"

export type FormState = { error?: string; ok?: boolean } | null

const SPLIT = z.enum(["full_body", "upper_lower", "push_pull_legs", "body_part", "hybrid", "running", "custom"])
const blank = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null)
const int = (v: FormDataEntryValue | null) => {
  const s = blank(v)
  return s === null ? null : Number.parseInt(s, 10)
}

// ---------------------------------------------------------------------------
// Training programs
// ---------------------------------------------------------------------------

export async function createProgram(_: FormState, form: FormData): Promise<FormState> {
  const name = blank(form.get("name"))
  if (!name) return { error: "Give the plan a name." }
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
    if (error || !data) return { error: "Couldn't create the plan. Please try again." }
    id = data.id
    await supabase.rpc("save_program_days", { p_program: id, p_days: starterDays(split.success ? split.data : "custom") })
  }
  revalidatePath("/training")
  redirect(`/training/${id}`)
}

const ProgramMeta = z.object({
  name: z.string().trim().min(1, "Give the plan a name.").max(120),
  description: z.string().max(2000).nullable(),
  split: SPLIT,
  weeks: z.number().int().min(1).max(52).nullable(),
  is_template: z.boolean(),
})

const short = (n: number) => z.string().max(n)
const SaveSet = z.object({ kind: z.enum(["warmup", "working", "drop", "failure"]), reps: short(20), weight: short(10), rpe: short(4), time: short(20) })
const SaveExercise = z.object({
  name: z.string().trim().min(1).max(120),
  exercise_id: z.string().max(80).nullable(),
  measure: z.enum(["weight_reps", "reps_only", "bodyweight_reps", "duration", "distance_duration", "weight_duration"]),
  set_list: z.array(SaveSet).max(30),
  sets: z.string().regex(/^\d{0,2}$/),
  reps: short(40),
  load: short(40),
  rest: short(40),
  rest_seconds: z.number().int().min(0).max(900).nullable(),
  superset: z.string().max(40).nullable(),
  notes: short(500),
})
const SaveDays = z.array(z.object({ name: short(80), exercises: z.array(SaveExercise).max(40) })).max(14)
export type SaveDaysInput = z.input<typeof SaveDays>

/** Saves the program's details and its whole day-by-day plan, set by set. */
export async function saveProgram(id: string, meta: z.input<typeof ProgramMeta>, input: SaveDaysInput): Promise<{ error?: string }> {
  const parsed = ProgramMeta.safeParse(meta)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const daysParsed = SaveDays.safeParse(input)
  if (!daysParsed.success) return { error: "Something in the plan couldn't be saved. Check the sets and try again." }
  const days = daysParsed.data
  const { supabase, wsId } = await getScope()
  const { error } = await supabase.from("programs").update(parsed.data).eq("id", id).eq("workspace_id", wsId)
  if (error) return { error: "Couldn't save. Please try again." }
  const { error: daysError } = await supabase.rpc("save_program_days", { p_program: id, p_days: days })
  if (daysError) return { error: "Couldn't save the days. Please try again." }
  revalidatePath("/training")
  revalidatePath(`/training/${id}`)
  return {}
}

export async function duplicateProgram(id: string, asTemplate = false) {
  const { supabase } = await getScope()
  const { data: src } = await supabase.from("programs").select("name").eq("id", id).single()
  const { data, error } = await supabase.rpc("duplicate_program", {
    p_program: id,
    p_name: `${src?.name ?? "Training plan"}${asTemplate ? " template" : " (copy)"}`.slice(0, 120),
    p_template: asTemplate,
  })
  if (error || !data) throw new Error("Couldn't duplicate the plan.")
  revalidatePath("/training")
  redirect(`/training/${data}`)
}

export async function archiveProgram(id: string, archived: boolean) {
  const { supabase, wsId } = await getScope()
  await supabase.from("programs").update({ archived_at: archived ? new Date().toISOString() : null }).eq("id", id).eq("workspace_id", wsId)
  revalidatePath("/training")
  revalidatePath(`/training/${id}`)
}

export async function deleteProgram(id: string) {
  const { supabase, wsId } = await getScope()
  await supabase.from("programs").delete().eq("id", id).eq("workspace_id", wsId)
  revalidatePath("/", "layout")
  redirect("/training")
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
