"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getScope } from "@/lib/dal"
import { addNotes, addStack, Items, toItems, type OwnSupplement, type SupplementItem } from "@/lib/supplements"

type Result = { error?: string }
const Id = z.uuid()
const notes = (max: number) => z.string().trim().max(max).transform((s) => s || null)

const Stack = z.object({ name: z.string().trim().min(1, "Give the stack a name.").max(120), items: Items.min(1, "Add at least one supplement."), notes: notes(2000) })
type StackInput = { name: string; items: SupplementItem[]; notes: string }

export async function saveStack(id: string | null, input: StackInput): Promise<Result & { id?: string }> {
  const parsed = Stack.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { supabase, wsId } = await getScope()
  const table = supabase.from("supplement_stacks")
  const { data, error } = id
    ? await table.update(parsed.data).eq("id", id).eq("workspace_id", wsId).select("id").maybeSingle()
    : await table.insert({ ...parsed.data, workspace_id: wsId }).select("id").single()
  if (error || !data) return { error: "Couldn't save the stack. Please try again." }
  revalidatePath("/nutrition", "layout")
  return { id: data.id }
}

export async function deleteStack(id: string): Promise<Result> {
  const { supabase, wsId } = await getScope()
  const { error } = await supabase.from("supplement_stacks").delete().eq("id", id).eq("workspace_id", wsId)
  if (error) return { error: "Couldn't delete the stack. Please try again." }
  revalidatePath("/nutrition", "layout")
  return {}
}

/** Gives each client their own copy, on top of whatever they already take. */
export async function giveStack(id: string, clientIds: string[]): Promise<Result> {
  const ids = z.array(Id).min(1).max(500).safeParse(clientIds)
  if (!ids.success) return { error: "Choose at least one client." }
  const { supabase, wsId } = await getScope()
  const [{ data: stack }, { data: now, error: failed }] = await Promise.all([
    supabase.from("supplement_stacks").select("items, notes").eq("id", id).eq("workspace_id", wsId).maybeSingle(),
    supabase.from("client_supplements").select("client_id, items, notes").eq("workspace_id", wsId).in("client_id", ids.data),
  ])
  if (!stack || failed) return { error: "Couldn't give them the stack. Please try again." }
  const has = new Map(now?.map((c) => [c.client_id, c]))
  const { error } = await supabase.from("client_supplements").upsert(ids.data.map((client_id) => ({
    client_id, workspace_id: wsId, updated_at: new Date().toISOString(),
    items: addStack(toItems(has.get(client_id)?.items), toItems(stack.items)),
    notes: addNotes(has.get(client_id)?.notes ?? null, stack.notes),
  })), { onConflict: "client_id" })
  if (error) return { error: "Couldn't give them the stack. Please try again." }
  revalidatePath("/", "layout")
  return {}
}

/** What one client takes. Taking the last one off clears it all, their answer too. */
export async function saveClientSupplements(clientId: string, input: { items: SupplementItem[]; notes: string }): Promise<Result> {
  const parsed = z.object({ items: Items, notes: notes(4000) }).safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { supabase, wsId } = await getScope()
  const table = supabase.from("client_supplements")
  const { error } = parsed.data.items.length
    ? await table.upsert({ ...parsed.data, client_id: clientId, workspace_id: wsId, updated_at: new Date().toISOString() }, { onConflict: "client_id" })
    : await table.delete().eq("client_id", clientId).eq("workspace_id", wsId)
  if (error) return { error: "Couldn't save. Please try again." }
  revalidatePath("/", "layout")
  return {}
}

const Own = z.object({
  name: z.string().trim().min(1, "Give it a name.").max(80),
  link_url: z.union([z.literal("").transform(() => null), z.url({ protocol: /^https?$/, error: "The link should start with https://" }).max(2000)]),
})

/** Adds one of their own to the library, or changes it. Clients and stacks that have it keep the name they were given. */
export async function saveOwn(id: string | null, input: { name: string; link_url: string }): Promise<Result & { own?: OwnSupplement }> {
  const parsed = Own.safeParse({ name: input.name, link_url: input.link_url.trim() })
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { supabase, wsId } = await getScope()
  const table = supabase.from("own_supplements")
  const { data, error } = id
    ? await table.update(parsed.data).eq("id", id).eq("workspace_id", wsId).select("id, name, link_url").maybeSingle()
    : await table.insert({ ...parsed.data, workspace_id: wsId }).select("id, name, link_url").single()
  if (error || !data) return { error: "Couldn't save it. Please try again." }
  revalidatePath("/nutrition", "layout")
  return { own: data }
}

export async function deleteOwn(id: string): Promise<Result> {
  const { supabase, wsId } = await getScope()
  const { error } = await supabase.from("own_supplements").delete().eq("id", id).eq("workspace_id", wsId)
  if (error) return { error: "Couldn't remove it. Please try again." }
  revalidatePath("/nutrition", "layout")
  return {}
}
