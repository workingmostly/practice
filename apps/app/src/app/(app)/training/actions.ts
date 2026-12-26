"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { DoneSchema, SessionSchema } from "@/lib/conditioning"
import { getScope } from "@/lib/dal"
import { guideFor } from "@/lib/exercises/guides"
import { EXERCISES } from "@/lib/exercises/library"
import { strongLink } from "@/lib/strong"
import { toOffers } from "@/lib/offers"
import { BLANK, BLANK_SESSION, isStarter, starterDays } from "@/lib/starter-programs"

export type FormState = { error?: string; ok?: boolean } | null

const blank = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null)
const int = (v: FormDataEntryValue | null) => {
  const s = blank(v)
  return s === null ? null : Number.parseInt(s, 10)
}

// ---------------------------------------------------------------------------
// Training programs
// ---------------------------------------------------------------------------

/** How to do one of the library's exercises, for the builder. */
export async function exerciseGuide(id: string) {
  await getScope()
  const ex = EXERCISES.find((e) => e.id === id)
  return ex ? guideFor(ex) : null
}

export async function createProgram(_: FormState, form: FormData): Promise<FormState> {
  const name = blank(form.get("name"))
  if (!name) return { error: "Give the plan a name." }
  // A program starts from one of the coach's templates (copied), one of Practice's, or blank.
  const starter = String(form.get("starter") ?? BLANK)
  const weeks = int(form.get("weeks"))
  if (weeks !== null && (Number.isNaN(weeks) || weeks < 1 || weeks > 52)) return { error: "Weeks should be between 1 and 52." }
  const template = blank(form.get("template_id"))
  const { supabase, wsId, workspace } = await getScope()

  let id: string
  if (template) {
    const { data, error } = await supabase.rpc("duplicate_program", { p_program: template, p_name: name.slice(0, 120) })
    if (error || !data) return { error: "Couldn't copy that template." }
    id = data
    await supabase.from("programs").update({ is_template: false, ...(weeks ? { weeks } : {}) }).eq("id", id)
  } else {
    const { data, error } = await supabase
      .from("programs")
      .insert({ workspace_id: wsId, name: name.slice(0, 120), weeks, is_template: form.get("is_template") === "on" })
      .select("id")
      .single()
    if (error || !data) return { error: "Couldn't create the plan. Try again." }
    id = data.id
    const days = starterDays(starter !== BLANK && isStarter(starter) ? starter : toOffers(workspace.coaches).includes("strength") ? BLANK : BLANK_SESSION)
    await supabase.rpc("save_program_days", { p_program: id, p_days: days })
  }
  revalidatePath("/training")
  redirect(`/training/${id}`)
}

const ProgramMeta = z.object({
  name: z.string().trim().min(1, "Give the plan a name.").max(120),
  description: z.string().max(2000).nullable(),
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
const SaveDays = z.array(z.object({
  name: short(80),
  strong_url: z.string().max(500).refine((u) => strongLink(u) === u).nullish(),
  strong_for: short(40).nullish(),
  exercises: z.array(SaveExercise).max(40),
  session: SessionSchema.nullish(),
})).max(14)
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
    p_name: `${src?.name ?? "Plan"}${asTemplate ? " template" : " (copy)"}`.slice(0, 120),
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

/** Puts these clients on the program, ending whichever one they were on. */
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
// Workouts played in Practice
// ---------------------------------------------------------------------------

const LogSet = z.object({ kind: z.enum(["warmup", "working", "drop", "failure"]), reps: short(6), weight: short(8), time: short(20), done: z.boolean() })
const Log = z.object({
  dayPosition: z.number().int().min(0).max(30),
  dayName: z.string().trim().min(1).max(80),
  startedAt: z.iso.datetime(),
  entries: z.array(z.object({
    exercise_id: z.string().max(80).nullable(),
    name: z.string().trim().min(1).max(120),
    measure: z.enum(["weight_reps", "reps_only", "bodyweight_reps", "duration", "distance_duration", "weight_duration"]),
    sets: z.array(LogSet).max(30),
    session: DoneSchema.optional(),
  })).max(40),
})
export type LogInput = z.input<typeof Log>

/** Saves a workout the coach played with a client to that client's record. */
export async function logWorkout(programId: string, log: LogInput, clientId: string | null): Promise<{ error?: string }> {
  if (!clientId) return { error: "Choose who to save it for." }
  const parsed = Log.safeParse(log)
  if (!parsed.success) return { error: "Something in the workout couldn't be saved." }
  const { supabase, wsId } = await getScope()
  const started = new Date(parsed.data.startedAt)
  const { error } = await supabase.from("workout_logs").insert({
    workspace_id: wsId,
    client_id: clientId,
    program_id: programId,
    day_name: parsed.data.dayName,
    day_position: parsed.data.dayPosition,
    started_at: (started > new Date() ? new Date() : started).toISOString(),
    entries: parsed.data.entries,
    logged_by: "coach",
  })
  if (error) return { error: "Couldn't save the workout. Try again." }
  revalidatePath(`/clients`)
  return {}
}
