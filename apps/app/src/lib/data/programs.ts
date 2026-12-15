import "server-only"
import { getScope } from "@/lib/dal"

type Person = { id: string; name: string; avatar_url: string | null }

export async function listPrograms() {
  const { supabase, wsId } = await getScope()
  const { data } = await supabase
    .from("programs")
    .select("id, name, split, weeks, is_template, archived_at, updated_at, program_days(id), client_programs(is_current, clients(id, name, avatar_url))")
    .eq("workspace_id", wsId)
    .order("updated_at", { ascending: false })
  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    split: p.split,
    weeks: p.weeks,
    isTemplate: p.is_template,
    archived: Boolean(p.archived_at),
    days: p.program_days.length,
    clients: p.client_programs.filter((c) => c.is_current && c.clients).map((c) => c.clients as Person),
  }))
}

export async function getProgram(id: string) {
  const { supabase, wsId } = await getScope()
  const { data: program } = await supabase
    .from("programs")
    .select("*, program_days(id, position, name, program_exercises(id, position, name, sets, reps, load, rest, notes))")
    .eq("workspace_id", wsId)
    .eq("id", id)
    .maybeSingle()
  if (!program) return null
  const [{ data: on }, { data: clients }] = await Promise.all([
    supabase.from("client_programs").select("starts_on, clients(id, name, avatar_url)").eq("program_id", id).eq("is_current", true),
    supabase.from("clients").select("id, name").eq("workspace_id", wsId).in("status", ["active", "paused", "lead"]).order("name"),
  ])
  const days = [...program.program_days]
    .sort((a, b) => a.position - b.position)
    .map((d) => ({
      name: d.name,
      exercises: [...d.program_exercises]
        .sort((a, b) => a.position - b.position)
        .map((e) => ({ name: e.name, sets: e.sets?.toString() ?? "", reps: e.reps ?? "", load: e.load ?? "", rest: e.rest ?? "", notes: e.notes ?? "" })),
    }))
  return {
    program,
    days,
    onProgram: (on ?? []).filter((o) => o.clients).map((o) => ({ ...(o.clients as Person), since: o.starts_on })),
    clients: clients ?? [],
  }
}

export async function listPlans() {
  const { supabase, wsId } = await getScope()
  const { data } = await supabase
    .from("nutrition_plans")
    .select("id, name, calories, protein_g, carbs_g, fat_g, link_url, is_template, archived_at, client_nutrition(is_current, clients(id, name, avatar_url))")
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
    supabase.from("client_nutrition").select("starts_on, clients(id, name, avatar_url)").eq("nutrition_plan_id", id).eq("is_current", true),
    supabase.from("clients").select("id, name").eq("workspace_id", wsId).in("status", ["active", "paused", "lead"]).order("name"),
  ])
  return {
    plan,
    onPlan: (on ?? []).filter((o) => o.clients).map((o) => ({ ...(o.clients as Person), since: o.starts_on })),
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
