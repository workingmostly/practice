import "server-only"
import { cache } from "react"
import { redirect } from "next/navigation"
import { phoneToken } from "@/lib/phone-token"
import { createClient } from "@/lib/supabase/server"
import { markActive } from "@/lib/team"
import type { Tables } from "@/lib/supabase/types"

/**
 * Data access layer: the one place that reads the session.
 * Each function is cached for the length of a request, so pages and components can call
 * them freely. They read cookies, so call them inside a <Suspense> boundary. (From the iPhone app they
 * use the token it sent instead: see lib/phone.ts.)
 */

export type CurrentUser = { id: string; email: string | null; name: string | null; avatarUrl: string | null }

export const getUser = cache(async (): Promise<CurrentUser> => {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims(phoneToken())
  const claims = data?.claims
  if (!claims?.sub) redirect("/login")
  const meta = (claims.user_metadata ?? {}) as Record<string, string | undefined>
  return {
    id: claims.sub,
    email: (claims.email as string | undefined) ?? null,
    name: meta.full_name ?? meta.name ?? null,
    avatarUrl: meta.avatar_url ?? meta.picture ?? null,
  }
})

export type CurrentWorkspace = Tables<"workspaces"> & { role: string }

/** The coach's business. Sends them to onboarding if they haven't created one yet. */
export const getWorkspace = cache(async (): Promise<CurrentWorkspace> => {
  const user = await getUser()
  const supabase = await createClient()
  const { data } = await supabase
    .from("workspace_members")
    .select("role, workspaces(*)")
    .eq("user_id", user.id)
    .order("created_at")
    .limit(1)
    .maybeSingle()
  const ws = data?.workspaces as Tables<"workspaces"> | null | undefined
  if (!data || !ws) redirect("/onboarding")
  markActive(user.id)
  return { ...ws, role: data.role }
})

/** Whether they've been let in. While Practice opens up gradually, new accounts wait to be approved in Admin. */
export const hasAccess = cache(async () => {
  await getUser()
  const { data, error } = await (await createClient()).rpc("has_access")
  if (error) throw error
  return data
})

/** Supabase client plus the current workspace id: the usual starting point for a page's queries. */
export async function getScope() {
  const [supabase, workspace] = await Promise.all([createClient(), getWorkspace()])
  return { supabase, workspace, wsId: workspace.id }
}
