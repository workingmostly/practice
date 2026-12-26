"use server"

import { tell } from "@/lib/notify"
import { createClient } from "@/lib/supabase/server"

/** Sends an enquiry from a coach's public profile to their Inbox. */
export async function submitEnquiry(handle: string, answers: Record<string, string>): Promise<{ error?: string }> {
  const clean = Object.fromEntries(
    Object.entries(answers).slice(0, 25).map(([k, v]) => [k.slice(0, 40), String(v).slice(0, 4000)]),
  )
  if (!clean.name?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email ?? "")) return { error: "Add your name and a valid email." }
  if (clean.website) return {} // honeypot: bots fill every field
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("submit_intake", { p_handle: handle, p_answers: clean })
  if (error || !data) return { error: "Couldn't send your message. Please try again." }
  tell(async (db) => {
    const { data: ws } = await db.from("workspaces").select("id").eq("handle", handle.toLowerCase()).maybeSingle()
    if (!ws) return null
    const { data: item } = await db.from("inbox_items").select("id").eq("workspace_id", ws.id).eq("kind", "enquiry").eq("from_name", clean.name).order("received_at", { ascending: false }).limit(1).maybeSingle()
    // Not what they wrote: people mention injuries and health.
    return { wsId: ws.id, kind: "enquiry", key: `enquiry:${crypto.randomUUID()}`, title: `New enquiry from ${clean.name.trim().slice(0, 80)}`, body: "See what they’re looking for and reply.", path: "/inbox", phone: item ? `inbox/${item.id}` : "inbox" }
  })
  return {}
}
