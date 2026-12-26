import "server-only"
import { cache } from "react"
import { getScope } from "@/lib/dal"
import type { OwnDomain } from "@/lib/domains"
import { freeSeats, isLive, LEAST_SEATS, type Plan } from "@/lib/plan"

/** The practice's plan and how many clients count towards it. Read once per request. */
export const getPlan = cache(async (): Promise<Plan> => {
  const { supabase, wsId, workspace } = await getScope()
  const [{ count }, { data: row }] = await Promise.all([
    supabase.from("clients").select("id", { count: "exact", head: true }).eq("workspace_id", wsId).eq("status", "active"),
    supabase.from("practice_plans").select("*").eq("workspace_id", wsId).maybeSingle(),
  ])
  const active = count ?? 0
  const card = row?.card_brand && row.card_last4 ? { brand: row.card_brand, last4: row.card_last4, issuer: row.card_issuer ?? null } : null
  const owner = workspace.role === "owner"
  const ended = !isLive(row?.status) && Boolean(row?.stripe_subscription_id)
  if (workspace.unlimited) {
    return { active, free: freeSeats(0, true), reserved: 0, live: true, unlimited: true, pastDue: false, over: false, ended, endsOn: null, renewsOn: null, credit: 0, card, owner }
  }
  const live = isLive(row?.status)
  const free = freeSeats(workspace.bonus_free_clients)
  return {
    active,
    free,
    reserved: live ? Math.max(row?.reserved ?? 0, LEAST_SEATS) : 0,
    live,
    unlimited: false,
    pastDue: row?.status === "past_due",
    over: !live && active > free,
    ended,
    endsOn: live && row?.cancel_at_period_end ? row.period_end : null,
    renewsOn: live && !row?.cancel_at_period_end ? (row?.period_end ?? null) : null,
    credit: row?.credit_pence ?? 0,
    card,
    owner,
  }
})

/** The practice's own domain for its profile, if it has set one up. */
export async function getOwnDomain(): Promise<OwnDomain | null> {
  const { supabase, wsId } = await getScope()
  const { data } = await supabase.from("practice_domains").select("domain, live_at").eq("workspace_id", wsId).maybeSingle()
  return data ? { domain: data.domain, live: Boolean(data.live_at) } : null
}
