import "server-only"
import { getScope, getWorkspace } from "@/lib/dal"
import { formatTime } from "@/lib/format"
import type { NavKey } from "@/lib/nav"
import { toOffers, type Offers } from "@/lib/offers"

export type NavMeta = Partial<Record<NavKey, string>>

/** The small grey labels beside sidebar items: counts and the next thing on. */
export async function getNavMeta(): Promise<NavMeta> {
  const { supabase, wsId, workspace } = await getScope()
  const now = new Date()
  const endOfDay = new Date(now)
  endOfDay.setHours(23, 59, 59, 999)

  const [inbox, next, review, unpaid] = await Promise.all([
    supabase.from("inbox_items").select("id", { count: "exact", head: true })
      .eq("workspace_id", wsId).is("read_at", null).is("archived_at", null),
    supabase.from("events").select("title, kind, starts_at")
      .eq("workspace_id", wsId).neq("status", "cancelled").eq("all_day", false).gte("starts_at", now.toISOString())
      .lte("starts_at", endOfDay.toISOString()).order("starts_at").limit(1).maybeSingle(),
    supabase.from("check_ins").select("id", { count: "exact", head: true })
      .eq("workspace_id", wsId).eq("status", "to_review"),
    supabase.from("invoices").select("id", { count: "exact", head: true })
      .eq("workspace_id", wsId).in("status", ["open", "failed"]),
  ])

  const meta: NavMeta = {}
  if (inbox.count) meta.inbox = String(inbox.count)
  if (next.data) {
    const label = next.data.kind === "check_in" ? "Check-in" : next.data.kind === "session" ? "Session" : next.data.kind === "consult" ? "Consult" : "Next"
    meta.calendar = `${label} ${formatTime(next.data.starts_at, workspace.timezone)}`
  }
  // Check-ins live in Calendar now: ones waiting for notes matter more than what's next today.
  if (review.count) meta.calendar = `${review.count} to review`
  if (unpaid.count) meta.billing = `${unpaid.count} unpaid`
  return meta
}

/** What the practice coaches, which decides whether Training and Nutrition are in the sidebar. */
export async function getOffers(): Promise<Offers> {
  return toOffers((await getWorkspace()).offers)
}

/** Whether this coach has approved an AI app (ChatGPT, Claude) to read their practice, so the sidebar stops suggesting it. */
export async function hasAiApp(): Promise<boolean> {
  const { supabase } = await getScope()
  return supabase.auth.oauth.listGrants().then((r) => (r.data ?? []).length > 0, () => false)
}
