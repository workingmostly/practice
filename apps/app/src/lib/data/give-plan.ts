import "server-only"
import type { getScope } from "@/lib/dal"
import { CHOICES, onNewPlan, toItems, type OnNewPlan } from "@/lib/supplements"

/** Who already takes something, when a plan has supplements of its own and the coach has to say what happens to theirs. */
export type Ask = { names: string[] }
export type Given = { error?: string; ask?: Ask }

const FAILED = { error: "Couldn't assign the plan. Please try again." }

/** Makes a nutrition plan these clients' current one. Nothing changes for anyone while there's something to ask. */
export async function givePlan({ supabase, wsId }: Pick<Awaited<ReturnType<typeof getScope>>, "supabase" | "wsId">, planId: string, ids: string[], choice?: OnNewPlan): Promise<Given> {
  const picked = CHOICES.find((c) => c === choice)
  const [{ data: plan }, { data: on, error: e1 }, { data: own, error: e2 }, { data: people }] = await Promise.all([
    supabase.from("nutrition_plans").select("*").eq("id", planId).eq("workspace_id", wsId).maybeSingle(),
    supabase.from("client_nutrition").select("client_id, nutrition_plans(*)").eq("workspace_id", wsId).eq("is_current", true).in("client_id", ids),
    supabase.from("client_supplements").select("client_id, items").eq("workspace_id", wsId).in("client_id", ids),
    supabase.from("clients").select("id, name").eq("workspace_id", wsId).in("id", ids).order("name"),
  ])
  if (!plan || e1 || e2 || !people) return FAILED
  const next = toItems(plan.supplements)
  const changes = people.map((c) => {
    const theirs = own?.find((o) => o.client_id === c.id)
    const was = on?.find((o) => o.client_id === c.id)?.nutrition_plans
    return { ...c, to: onNewPlan(theirs?.items ? toItems(theirs.items) : null, toItems(was?.supplements), next, picked) }
  })
  const asking = changes.filter((c) => c.to === "ask")
  if (asking.length) return { ask: { names: asking.map((c) => c.name) } }

  const today = new Date().toISOString().slice(0, 10)
  const keeps = changes.flatMap((c) => (typeof c.to === "object" ? [{ client_id: c.id, workspace_id: wsId, items: c.to.items, updated_at: new Date().toISOString() }] : []))
  const follow = changes.filter((c) => c.to === "follow").map((c) => c.id)
  // What they keep is saved before the plan it may have come from goes.
  if (keeps.length && (await supabase.from("client_supplements").upsert(keeps, { onConflict: "client_id" })).error) return FAILED
  const { error: ended } = await supabase.from("client_nutrition").update({ is_current: false, ends_on: today }).eq("workspace_id", wsId).eq("is_current", true).in("client_id", ids)
  if (ended) return FAILED
  const { error } = await supabase.from("client_nutrition").insert(people.map((c) => ({ workspace_id: wsId, client_id: c.id, nutrition_plan_id: planId })))
  if (error) return FAILED
  if (follow.length) await supabase.from("client_supplements").delete().eq("workspace_id", wsId).in("client_id", follow)
  return {}
}
