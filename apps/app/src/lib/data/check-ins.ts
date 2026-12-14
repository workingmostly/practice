import "server-only"
import { getScope } from "@/lib/dal"
import { formatWhen } from "@/lib/format"

/** Check-ins whose time has passed move to "to review" so they're never forgotten. */
async function rollOver() {
  const { supabase, wsId } = await getScope()
  await supabase.from("check_ins").update({ status: "to_review" })
    .eq("workspace_id", wsId).eq("status", "upcoming").lt("scheduled_at", new Date(Date.now() - 30 * 60_000).toISOString())
}

export async function listCheckIns(status: string) {
  await rollOver()
  const { supabase, wsId, workspace } = await getScope()
  const now = new Date()
  const [{ data }, counts, { data: clients }] = await Promise.all([
    supabase.from("check_ins")
      .select("id, status, scheduled_at, notes, transcript_source, clients(id, name, avatar_url), events(meet_url)")
      .eq("workspace_id", wsId).eq("status", status)
      .order("scheduled_at", { ascending: status === "upcoming", nullsFirst: false }).limit(200),
    supabase.from("check_ins").select("status").eq("workspace_id", wsId),
    supabase.from("clients").select("id, name").eq("workspace_id", wsId).in("status", ["active", "paused"]).order("name"),
  ])
  const count: Record<string, number> = {}
  for (const c of counts.data ?? []) count[c.status] = (count[c.status] ?? 0) + 1
  return {
    counts: count,
    clients: clients ?? [],
    items: (data ?? []).map((c) => ({
      id: c.id,
      status: c.status,
      when: c.scheduled_at ? formatWhen(c.scheduled_at, workspace.timezone, now) : "Unscheduled",
      preview: c.notes?.slice(0, 140) ?? null,
      hasTranscript: Boolean(c.transcript_source),
      client: c.clients as { id: string; name: string; avatar_url: string | null } | null,
      meetUrl: (c.events as { meet_url: string | null } | null)?.meet_url ?? null,
    })),
  }
}

export async function getCheckIn(id: string) {
  const { supabase, wsId, workspace } = await getScope()
  const { data } = await supabase.from("check_ins")
    .select("*, clients(id, name, avatar_url, goals), events(id, title, meet_url, starts_at)")
    .eq("workspace_id", wsId).eq("id", id).maybeSingle()
  if (!data) return null
  const client = data.clients as { id: string; name: string; avatar_url: string | null; goals: string[] } | null
  const { data: previous } = client
    ? await supabase.from("check_ins").select("id, scheduled_at, notes").eq("client_id", client.id).neq("id", id)
      .lt("scheduled_at", data.scheduled_at ?? new Date().toISOString()).order("scheduled_at", { ascending: false }).limit(3)
    : { data: [] }
  return {
    checkIn: data,
    client,
    event: data.events as { id: string; title: string; meet_url: string | null; starts_at: string } | null,
    when: data.scheduled_at ? formatWhen(data.scheduled_at, workspace.timezone) : "Unscheduled",
    previous: (previous ?? []).map((p) => ({ ...p, when: p.scheduled_at ? formatWhen(p.scheduled_at, workspace.timezone) : "" })),
  }
}
