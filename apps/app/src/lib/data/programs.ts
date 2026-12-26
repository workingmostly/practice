import "server-only"
import { getScope } from "@/lib/dal"
import type { ContactDetails } from "@/lib/clients"
import { env } from "@/lib/env"
import { toSession } from "@/lib/conditioning"
import type { SavedDay } from "@/lib/exercises/convert"
import { programBalance } from "./balance"

type Person = { id: string; name: string; avatar_url: string | null }

export async function listPrograms() {
  const { supabase, wsId } = await getScope()
  const { data } = await supabase
    .from("programs")
    .select("id, name, weeks, is_template, archived_at, updated_at, program_days(name, position, session, program_exercises(position, name, sets, reps, load, rest, notes, exercise_id, measure, set_list, rest_seconds, superset)), client_programs(is_current, clients(id, name, avatar_url))")
    .eq("workspace_id", wsId)
    .order("updated_at", { ascending: false })
  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    weeks: p.weeks,
    isTemplate: p.is_template,
    archived: Boolean(p.archived_at),
    days: p.program_days.length,
    dayNames: [...p.program_days].sort((a, b) => a.position - b.position).map((d) => d.name),
    balance: programBalance(p.program_days as SavedDay[]),
    sessions: p.program_days.flatMap((d) => (d.session ? [toSession(d.session)] : [])),
    clients: p.client_programs.filter((c) => c.is_current && c.clients).map((c) => c.clients as Person),
  }))
}

export async function getProgram(id: string) {
  const { supabase, wsId } = await getScope()
  const { data: program } = await supabase
    .from("programs")
    .select("*, program_days(id, position, name, session, strong_url, strong_for, program_exercises(position, name, sets, reps, load, rest, notes, exercise_id, measure, set_list, rest_seconds, superset))")
    .eq("workspace_id", wsId)
    .eq("id", id)
    .maybeSingle()
  if (!program) return null
  const [{ data: on }, { data: clients }] = await Promise.all([
    supabase.from("client_programs").select("starts_on, share_token, clients(id, name, avatar_url, preferred_contact, contact_handle, email, phone)").eq("program_id", id).eq("is_current", true),
    supabase.from("clients").select("id, name").eq("workspace_id", wsId).in("status", ["active", "paused", "lead"]).order("name"),
  ])
  return {
    program,
    days: program.program_days as SavedDay[],
    // Each client's private plan link, to send them: it opens their program and plays its workouts.
    onProgram: (on ?? []).filter((o) => o.clients).map((o) => ({ ...(o.clients as Person & ContactDetails), since: o.starts_on, link: `${env.siteUrl}/w/${o.share_token}` })),
    clients: clients ?? [],
  }
}

export async function listPlans() {
  const { supabase, wsId } = await getScope()
  const { data } = await supabase
    .from("nutrition_plans")
    .select("*, client_nutrition(is_current, clients(id, name, avatar_url))")
    .eq("workspace_id", wsId)
    .order("updated_at", { ascending: false })
  return (data ?? []).map((p) => ({
    ...p,
    clients: p.client_nutrition.filter((c) => c.is_current && c.clients).map((c) => c.clients as Person),
  }))
}

export async function getPlan(id: string) {
  const { supabase, wsId } = await getScope()
  const { data: plan } = await supabase.from("nutrition_plans").select("*").eq("workspace_id", wsId).eq("id", id).maybeSingle()
  if (!plan) return null
  const [{ data: on }, { data: clients }] = await Promise.all([
    supabase.from("client_nutrition").select("starts_on, clients(id, name, avatar_url, nutrition_token, preferred_contact, contact_handle, email, phone)").eq("nutrition_plan_id", id).eq("is_current", true),
    supabase.from("clients").select("id, name").eq("workspace_id", wsId).in("status", ["active", "paused", "lead"]).order("name"),
  ])
  return {
    plan,
    // Each client's private nutrition link, to send them: their targets and food diary.
    onPlan: (on ?? []).filter((o) => o.clients).map((o) => {
      const { nutrition_token, ...person } = o.clients as Person & ContactDetails & { nutrition_token: string }
      return { ...person, since: o.starts_on, link: `${env.siteUrl}/n/${nutrition_token}` }
    }),
    clients: clients ?? [],
  }
}

export async function listProgramTemplates() {
  const { supabase, wsId } = await getScope()
  const { data } = await supabase.from("programs").select("id, name, program_days(name, position)")
    .eq("workspace_id", wsId).eq("is_template", true).is("archived_at", null).order("name")
  return (data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    days: [...t.program_days].sort((a, b) => a.position - b.position).map((d) => d.name),
  }))
}
