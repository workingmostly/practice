"use server"

import { redirect } from "next/navigation"
import { after } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getScope, getUser } from "@/lib/dal"
import { emailConfigured, sendEmail, TEAM_EMAIL } from "@/lib/email"

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/login")
}

export type SearchResult = { kind: string; id: string; title: string; subtitle: string | null }

export async function searchWorkspace(q: string): Promise<SearchResult[]> {
  const query = q.trim()
  if (query.length < 2) return []
  const { supabase, wsId } = await getScope()
  const { data } = await supabase.rpc("search_workspace", { ws: wsId, q: query.slice(0, 80) })
  return data ?? []
}

/** Product feedback, or a request for help, from the coach. Saved for Practice's admins to read. `id` is from the iPhone app, which may send the same message twice. */
export async function sendFeedback(kind: "feedback" | "support", message: string, page: string, id?: string): Promise<{ error?: string }> {
  const text = message.trim()
  if (!text) return { error: "Write a message first." }
  if (text.length > 5000) return { error: "That's a bit long. Keep it under 5,000 characters." }
  if (kind !== "feedback" && kind !== "support") return { error: "Something went wrong. Try again." }
  const [{ supabase, wsId, workspace }, user] = await Promise.all([getScope(), getUser()])
  const { error } = await supabase.from("feedback").insert({ ...(id ? { id } : null), workspace_id: wsId, kind, message: text, page: page.slice(0, 300) })
  if (id && error?.code === "23505") return {} // already here, and already emailed
  if (error) return { error: "Couldn't send that. Try again." }
  after(async () => {
    if (!emailConfigured()) return
    await sendEmail({ to: TEAM_EMAIL, replyTo: user.email ?? undefined, subject: `${kind === "support" ? "Support" : "Feedback"} from ${user.name ?? workspace.name}`, text: `${text}\n\n${workspace.name}\n${page.slice(0, 300)}` })
      .catch((e) => console.error("feedback email", e instanceof Error ? e.message : e))
  })
  return {}
}
