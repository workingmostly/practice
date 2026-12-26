"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { getScope } from "@/lib/dal"

const STATUSES = ["upcoming", "to_review", "done", "missed"] as const

export async function saveCheckIn(id: string, patch: { notes?: string; transcript?: string; status?: string }) {
  const { supabase, wsId } = await getScope()
  const update: { notes?: string | null; transcript?: string | null; transcript_source?: "manual" | null; status?: (typeof STATUSES)[number] } = {}
  if (patch.notes !== undefined) update.notes = patch.notes.slice(0, 50000) || null
  if (patch.transcript !== undefined) {
    update.transcript = patch.transcript.slice(0, 500000) || null
    update.transcript_source = patch.transcript ? "manual" : null
  }
  if (patch.status && (STATUSES as readonly string[]).includes(patch.status)) update.status = patch.status as (typeof STATUSES)[number]
  const { error } = await supabase.from("check_ins").update(update).eq("id", id).eq("workspace_id", wsId)
  if (error) throw new Error("Couldn't save the check-in.")
  revalidatePath("/", "layout")
}

/** A check-in that didn't happen on a call: a message thread, a form, a quick catch-up. */
export async function logCheckIn(clientId: string) {
  redirect(`/check-ins/${await addCheckIn(clientId)}`)
}

/** The same without going to it: the iPhone app opens it itself, under an id of its own, and maybe hours after it was written. */
export async function addCheckIn(clientId: string, id?: string, at?: Date): Promise<string> {
  const { supabase, wsId } = await getScope()
  if (id) {
    const { data: saved } = await supabase.from("check_ins").select("id").eq("id", id).eq("workspace_id", wsId).maybeSingle()
    if (saved) return saved.id
  }
  const { data, error } = await supabase
    .from("check_ins")
    .insert({ workspace_id: wsId, client_id: clientId, scheduled_at: (at ?? new Date()).toISOString(), status: "to_review", ...(id ? { id } : {}) })
    .select("id")
    .single()
  if (error || !data) throw new Error("Couldn't log the check-in.")
  revalidatePath("/", "layout")
  return data.id
}

export async function deleteCheckIn(id: string) {
  const { supabase, wsId } = await getScope()
  const { data } = await supabase.from("check_ins").delete().eq("id", id).eq("workspace_id", wsId).select("client_id").maybeSingle()
  revalidatePath("/", "layout")
  redirect(data?.client_id ? `/clients?client=${data.client_id}&tab=check-ins` : "/calendar")
}
