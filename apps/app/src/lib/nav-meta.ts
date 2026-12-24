import "server-only"
import { getScope, getWorkspace } from "@/lib/dal"
import { formatTime, periodStarts } from "@/lib/format"
import type { NavKey } from "@/lib/nav"
import { toOffers, type Offers } from "@/lib/offers"
import { PRACTICE_EVENTS } from "@/lib/practice-events"

/** Today's next event. On the calendar's pill its kind is an icon; `meta.calendar` says the same in words. */
export type NextEvent = { kind: string; time: string }
export type NavMeta = Partial<Record<NavKey, string>> & { next?: NextEvent; /** How many events are still to come today, for the collapsed sidebar. */ today?: number }

/** The small pills beside sidebar items: only what's waiting on the coach. Unpaid bills are waiting on clients, so they stay on Home and Billing. */
export async function getNavMeta(): Promise<NavMeta> {
  const { supabase, wsId, workspace } = await getScope()
  const now = new Date()
  const { tomorrow } = periodStarts(now, workspace.timezone)

  const [inbox, events, health] = await Promise.all([
    supabase.from("inbox_items").select("id", { count: "exact", head: true })
      .eq("workspace_id", wsId).is("read_at", null).is("archived_at", null),
    supabase.from("events").select("title, kind, starts_at")
      .eq("workspace_id", wsId).or(PRACTICE_EVENTS).neq("status", "cancelled").eq("all_day", false).gte("starts_at", now.toISOString())
      .lt("starts_at", tomorrow.toISOString()).order("starts_at").limit(100),
    // Clients whose waiver has something to talk through. Only their latest counts: signing again replaces it.
    supabase.from("signed_waivers").select("client_id, needs_review, clients!inner(status)")
      .eq("workspace_id", wsId).eq("clients.status", "active").order("signed_at", { ascending: false }).limit(1000),
  ])

  const meta: NavMeta = {}
  if (inbox.count) meta.inbox = String(inbox.count)
  const seen = new Set<string>()
  const toReview = (health.data ?? []).filter((s) => !seen.has(s.client_id) && seen.add(s.client_id) && s.needs_review).length
  if (toReview) meta.clients = String(toReview)
  const next = events.data?.[0]
  if (next) {
    const label = next.kind === "check_in" ? "Check-in" : next.kind === "session" ? "Session" : next.kind === "consult" ? "Consult" : "Next"
    const time = formatTime(next.starts_at, workspace.timezone)
    meta.calendar = `${label} ${time}`
    meta.next = { kind: next.kind, time }
    meta.today = events.data?.length
  }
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
