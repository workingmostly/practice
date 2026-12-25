import "server-only"
import { getScope } from "@/lib/dal"
import { toItems, type OwnSupplement, type SupplementItem } from "@/lib/supplements"

export type Stack = { id: string; name: string; notes: string | null; items: SupplementItem[] }

/** What there is to pick from beyond the library: the coach's stacks, and supplements of their own. */
export async function listSupplements(): Promise<{ stacks: Stack[]; own: OwnSupplement[] }> {
  const { supabase, wsId } = await getScope()
  const [{ data: stacks }, { data: own }] = await Promise.all([
    supabase.from("supplement_stacks").select("id, name, notes, items").eq("workspace_id", wsId).order("name"),
    supabase.from("own_supplements").select("id, name, link_url").eq("workspace_id", wsId).order("name"),
  ])
  return { stacks: (stacks ?? []).map((s) => ({ ...s, items: toItems(s.items) })), own: own ?? [] }
}

/** Everyone a stack can be given to. */
export async function listStackClients() {
  const { supabase, wsId } = await getScope()
  const { data } = await supabase.from("clients").select("id, name").eq("workspace_id", wsId).in("status", ["active", "paused", "lead"]).order("name")
  return data ?? []
}
