"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { getScope } from "@/lib/dal"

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
