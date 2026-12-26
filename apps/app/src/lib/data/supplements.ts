import "server-only"
import { getScope } from "@/lib/dal"
import { countUses, toItems, type OwnSupplement, type SupplementItem } from "@/lib/supplements"

/** One of the coach's plan templates that has supplements in it, to add in one go. */
export type SupplementTemplate = { id: string; name: string; notes: string | null; items: SupplementItem[] }

/** What there is to pick from beyond the library: the coach's templates, supplements of their own, and how much they use each one. */
export async function listSupplements(): Promise<{ templates: SupplementTemplate[]; own: OwnSupplement[]; uses: Record<string, number> }> {
  const { supabase, wsId } = await getScope()
  const [{ data: own }, { data: taken }, { data: plans }] = await Promise.all([
    supabase.from("own_supplements").select("id, name, link_url").eq("workspace_id", wsId).order("name"),
    supabase.from("client_supplements").select("items").eq("workspace_id", wsId),
    supabase.from("nutrition_plans").select("id, name, notes, supplements, calories, protein_g, carbs_g, fat_g, is_template, archived_at").eq("workspace_id", wsId).order("name"),
  ])
  const all = (plans ?? []).map((p) => ({ ...p, items: toItems(p.supplements) }))
  return {
    // Notes on a template with food in it are about the food.
    templates: all.filter((p) => p.is_template && !p.archived_at && p.items.length).map((p) => ({ id: p.id, name: p.name, items: p.items, notes: p.calories || p.protein_g || p.carbs_g || p.fat_g ? null : p.notes })),
    own: own ?? [],
    uses: countUses([...(taken ?? []).map((c) => toItems(c.items)), ...all.map((p) => p.items)]),
  }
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
