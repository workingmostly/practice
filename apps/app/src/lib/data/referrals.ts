import "server-only"
import { getScope } from "@/lib/dal"

/** How sharing their link is going: only ever numbers, not who. */
export async function getReferrals() {
  const { supabase, wsId } = await getScope()
  const [{ data: counts, error }, { data: rewards }] = await Promise.all([
    supabase.rpc("referral_counts", { p_workspace: wsId }).maybeSingle(),
    supabase.from("referral_rewards").select("pence, applied_at").eq("workspace_id", wsId),
  ])
  if (error) throw new Error("Couldn't load your referrals")
  const sum = (list: { pence: number }[]) => list.reduce((n, r) => n + r.pence, 0)
  return {
    joined: counts?.joined ?? 0, paid: counts?.paid ?? 0,
    earned: sum(rewards ?? []), /** Earned, but there's no bill for it to come off yet. */ waiting: sum((rewards ?? []).filter((r) => !r.applied_at)),
  }
}
