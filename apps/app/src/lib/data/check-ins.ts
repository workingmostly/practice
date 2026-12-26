import "server-only"
import { getScope } from "@/lib/dal"
import { formatWhen } from "@/lib/format"

/** One whose time has passed is waiting for its notes, whatever's saved: nothing has to run to move it on. */
export const checkInStatus = (status: string, at: string | null, now = Date.now()) =>
  status === "upcoming" && at && new Date(at).getTime() < now - 30 * 60_000 ? "to_review" : status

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
    checkIn: { ...data, status: checkInStatus(data.status, data.scheduled_at) },
    client,
    event: data.events as { id: string; title: string; meet_url: string | null; starts_at: string } | null,
    when: data.scheduled_at ? formatWhen(data.scheduled_at, workspace.timezone) : "Unscheduled",
    previous: (previous ?? []).map((p) => ({ ...p, when: p.scheduled_at ? formatWhen(p.scheduled_at, workspace.timezone) : "" })),
  }
}

/** Check-ins from the last fortnight that still have no notes, newest first. */
export async function checkInsToWriteUp() {
  const { supabase, wsId, workspace } = await getScope()
  const now = Date.now()
  const { data } = await supabase.from("check_ins").select("id, scheduled_at, clients(id, name, avatar_url)")
    .eq("workspace_id", wsId).in("status", ["upcoming", "to_review"]).is("notes", null)
    .gte("scheduled_at", new Date(now - 14 * 86_400_000).toISOString()).lt("scheduled_at", new Date(now - 30 * 60_000).toISOString())
    .order("scheduled_at", { ascending: false }).limit(5)
  return (data ?? []).flatMap((c) => {
    const client = c.clients as { id: string; name: string; avatar_url: string | null } | null
    return client && c.scheduled_at ? [{ id: c.id, when: formatWhen(c.scheduled_at, workspace.timezone), client: { id: client.id, name: client.name, avatarUrl: client.avatar_url } }] : []
  })
}
