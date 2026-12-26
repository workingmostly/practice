"use server"

import { revalidatePath } from "next/cache"
import { getScope } from "@/lib/dal"
import { refreshPhones } from "@/lib/notify"
import type { PlanGate } from "@/lib/plan"
import { checkPlan, clientsChanged } from "@/lib/practice-billing"

export async function markRead(id: string, read = true) {
  const { supabase, wsId } = await getScope()
  await supabase.from("inbox_items").update({ read_at: read ? new Date().toISOString() : null }).eq("id", id).eq("workspace_id", wsId)
  refreshPhones(wsId)
  revalidatePath("/", "layout")
}

export async function archiveItem(id: string, archived = true) {
  const { supabase, wsId } = await getScope()
  await supabase.from("inbox_items").update({ archived_at: archived ? new Date().toISOString() : null, read_at: new Date().toISOString() }).eq("id", id).eq("workspace_id", wsId)
  refreshPhones(wsId)
  revalidatePath("/", "layout")
}

export async function deleteItem(id: string) {
  const { supabase, wsId } = await getScope()
  await supabase.from("inbox_items").delete().eq("id", id).eq("workspace_id", wsId)
  refreshPhones(wsId)
  revalidatePath("/", "layout")
}

/** Turns an enquiry into a client, using the name, email, phone and goal they gave. */
export async function convertToClient(id: string): Promise<{ clientId?: string; error?: string; gate?: PlanGate; monthly?: number | null }> {
  const { supabase, wsId } = await getScope()
  const { data: item } = await supabase.from("inbox_items").select("*").eq("id", id).eq("workspace_id", wsId).single()
  if (!item) return { error: "Message not found." }
  if (item.client_id) return { clientId: item.client_id }
  const answers = (item.data ?? {}) as Record<string, string>
  const email = item.from_email ?? answers.email ?? null
  if (email) {
    const { data: existing } = await supabase.from("clients").select("id").eq("workspace_id", wsId).eq("email", email).maybeSingle()
    if (existing) {
      await supabase.from("inbox_items").update({ client_id: existing.id }).eq("id", id)
      revalidatePath("/", "layout")
      return { clientId: existing.id }
    }
  }
  const gate = await checkPlan(supabase, wsId, 1)
  if (gate) return { gate }
  const phone = answers.phone ?? Object.entries(answers).find(([k]) => /phone|mobile/i.test(k))?.[1] ?? null
  const { data: client, error } = await supabase.from("clients").insert({
    workspace_id: wsId,
    name: (item.from_name ?? answers.name ?? email ?? "New client").slice(0, 120),
    email,
    phone: phone?.slice(0, 40) ?? null,
    status: "active",
    preferred_contact: phone ? "whatsapp" : email ? "email" : null,
    contact_handle: phone ?? email,
    started_on: new Date().toISOString().slice(0, 10),
    // Their own words about what they want go in the notes; the coach picks goal tags later.
    notes: [answers.goal ?? item.body ?? null, ...Object.entries(answers).filter(([k]) => !["name", "email", "goal", "website"].includes(k)).map(([k, v]) => `${k}: ${v}`)]
      .filter(Boolean).join("\n\n").slice(0, 20000) || null,
  }).select("id").single()
  if (error || !client) return { error: "Couldn't create the client." }
  await supabase.from("inbox_items").update({ client_id: client.id, read_at: new Date().toISOString() }).eq("id", id)
  const monthly = await clientsChanged(supabase, wsId)
  revalidatePath("/", "layout")
  return { clientId: client.id, monthly }
}
