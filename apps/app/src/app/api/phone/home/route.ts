import { getHome } from "@/lib/data/home"
import { checkInsToWriteUp } from "@/lib/data/check-ins"
import { getScope } from "@/lib/dal"
import { forPhone } from "@/lib/phone"
import { currentPrograms } from "@/lib/phone-plans"

/** How many plans there are, and how many clients are following one. */
async function plans() {
  const { supabase, wsId } = await getScope()
  const count = { count: "exact", head: true } as const
  const [programs, following, nutrition, eating] = await Promise.all([
    supabase.from("programs").select("id", count).eq("workspace_id", wsId).eq("is_template", false).is("archived_at", null),
    supabase.from("client_programs").select("id", count).eq("workspace_id", wsId).eq("is_current", true),
    supabase.from("nutrition_plans").select("id", count).eq("workspace_id", wsId).eq("is_template", false).is("archived_at", null),
    supabase.from("client_nutrition").select("id", count).eq("workspace_id", wsId).eq("is_current", true),
  ])
  return { training: { plans: programs.count ?? 0, clients: following.count ?? 0 }, nutrition: { plans: nutrition.count ?? 0, clients: eating.count ?? 0 } }
}

export const GET = forPhone(async () => {
  const [home, toWriteUp, counts] = await Promise.all([getHome(), checkInsToWriteUp(), plans()])
  // Today's sessions with someone on a training plan can be started from here.
  const today = home.upcoming.filter((e) => e.kind === "session" && e.client && e.when.startsWith("Today"))
  const programs = await currentPrograms(today.map((e) => e.client!.id))
  const { activeClients, sessionsThisWeek, sessionsDone, paidThisMonth, outstanding, outstandingCount, newEnquiries } = home.stats
  return {
    currency: home.currency,
    stats: { activeClients, sessionsThisWeek, sessionsDone, paidThisMonth, outstanding, outstandingCount, newEnquiries },
    trends: home.trends,
    plans: counts,
    upcoming: home.upcoming.map((e) => ({
      id: e.id, title: e.title, kind: e.kind, source: e.source, when: e.when, location: e.location, meetUrl: e.meetUrl,
      client: e.client ? { id: e.client.id, name: e.client.name, avatarUrl: e.client.avatar_url } : null,
      program: (today.includes(e) && e.client && programs.get(e.client.id)) || null,
    })),
    enquiries: home.requests.filter((r) => r.unread).slice(0, 3).map((r) => ({ id: r.id, name: r.name, preview: r.said ?? r.preview, when: r.when })),
    toWriteUp,
    setupLeft: home.setup.filter((s) => !s.done).length,
  }
})
