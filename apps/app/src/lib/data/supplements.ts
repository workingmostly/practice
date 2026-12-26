import "server-only"
import { getScope } from "@/lib/dal"
import { countUses, toItems, type OwnSupplement, type SupplementItem } from "@/lib/supplements"

/** A supplement set: several saved together, to drop into plans or give to a client. */
export type Stack = { id: string; name: string; notes: string | null; items: SupplementItem[] }

/** What there is to pick from beyond the library: the coach's sets, supplements of their own, and how much they use each one. */
export async function listSupplements(): Promise<{ stacks: Stack[]; own: OwnSupplement[]; uses: Record<string, number> }> {
  const { supabase, wsId } = await getScope()
  const [{ data: stacks }, { data: own }, { data: taken }, { data: plans }] = await Promise.all([
    supabase.from("supplement_stacks").select("id, name, notes, items").eq("workspace_id", wsId).order("name"),
    supabase.from("own_supplements").select("id, name, link_url").eq("workspace_id", wsId).order("name"),
    supabase.from("client_supplements").select("items").eq("workspace_id", wsId),
    supabase.from("nutrition_plans").select("supplements").eq("workspace_id", wsId),
  ])
  const sets = (stacks ?? []).map((s) => ({ ...s, items: toItems(s.items) }))
  return { stacks: sets, own: own ?? [], uses: countUses([...sets.map((s) => s.items), ...(taken ?? []).map((c) => toItems(c.items)), ...(plans ?? []).map((p) => toItems(p.supplements))]) }
}

/** One client's name and what they take: their own list, or what's in their plan. */
export async function getClientSupplements(id: string) {
  const { supabase, wsId } = await getScope()
  const [{ data: client }, { data: taken }, { data: on }] = await Promise.all([
    supabase.from("clients").select("id, name").eq("workspace_id", wsId).eq("id", id).maybeSingle(),
    supabase.from("client_supplements").select("items, notes").eq("workspace_id", wsId).eq("client_id", id).maybeSingle(),
    supabase.from("client_nutrition").select("nutrition_plans(*)").eq("workspace_id", wsId).eq("client_id", id).eq("is_current", true).maybeSingle(),
  ])
  if (!client) return null
  const items = toItems(on?.nutrition_plans?.supplements)
  return {
    ...client, notes: taken?.notes ?? null, items: taken?.items ? toItems(taken.items) : items,
    /** Their current plan, when it has supplements. */
    plan: items.length ? { name: on!.nutrition_plans!.name, items } : null,
  }
}
