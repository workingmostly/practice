import "server-only"
import { getScope } from "@/lib/dal"
import { countUses, toItems, type OwnSupplement, type SupplementItem } from "@/lib/supplements"

/** A supplement plan: several saved together, to assign to clients. */
export type Stack = { id: string; name: string; notes: string | null; items: SupplementItem[] }

/** What there is to pick from beyond the library: the coach's plans, supplements of their own, and how much they use each one. */
export async function listSupplements(): Promise<{ stacks: Stack[]; own: OwnSupplement[]; uses: Record<string, number> }> {
  const { supabase, wsId } = await getScope()
  const [{ data: stacks }, { data: own }, { data: taken }] = await Promise.all([
    supabase.from("supplement_stacks").select("id, name, notes, items").eq("workspace_id", wsId).order("name"),
    supabase.from("own_supplements").select("id, name, link_url").eq("workspace_id", wsId).order("name"),
    supabase.from("client_supplements").select("items").eq("workspace_id", wsId),
  ])
  const plans = (stacks ?? []).map((s) => ({ ...s, items: toItems(s.items) }))
  return { stacks: plans, own: own ?? [], uses: countUses([...plans.map((p) => p.items), ...(taken ?? []).map((c) => toItems(c.items))]) }
}

/** One client's name and what they take. */
export async function getClientSupplements(id: string) {
  const { supabase, wsId } = await getScope()
  const [{ data: client }, { data: taken }] = await Promise.all([
    supabase.from("clients").select("id, name").eq("workspace_id", wsId).eq("id", id).maybeSingle(),
    supabase.from("client_supplements").select("items, notes").eq("workspace_id", wsId).eq("client_id", id).maybeSingle(),
  ])
  return client && { ...client, items: toItems(taken?.items), notes: taken?.notes ?? null }
}

/** Everyone a plan can be assigned to. */
export async function listStackClients() {
  const { supabase, wsId } = await getScope()
  const { data } = await supabase.from("clients").select("id, name").eq("workspace_id", wsId).in("status", ["active", "paused", "lead"]).order("name")
  return data ?? []
}
