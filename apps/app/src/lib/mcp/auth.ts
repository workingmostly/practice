import "server-only"
import { createClient as createSupabase, type SupabaseClient } from "@supabase/supabase-js"
import type { AuthInfo } from "@modelcontextprotocol/server"
import type { Database } from "@/lib/supabase/types"
import { env } from "@/lib/env"
import { isLive } from "@/lib/plan"

/** Where AI apps sign coaches in: Supabase Auth's OAuth 2.1 server for this project. */
export function authServerUrl() {
  return `${env.supabaseUrl}/auth/v1`
}

/**
 * Checks the bearer token an AI app sends (issued by Supabase when the coach approved it).
 * getClaims verifies the signature against the project's public keys and the expiry.
 */
export async function verifyToken(_req: Request, token?: string): Promise<AuthInfo | undefined> {
  if (!token) return undefined
  const supabase = createSupabase(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await supabase.auth.getClaims(token)
  const claims = data?.claims
  if (error || !claims?.sub || claims.role !== "authenticated") return undefined
  return {
    token,
    clientId: typeof claims.client_id === "string" ? claims.client_id : "",
    scopes: typeof claims.scope === "string" ? claims.scope.split(" ").filter(Boolean) : [],
    expiresAt: typeof claims.exp === "number" ? claims.exp : undefined,
    extra: { userId: claims.sub },
  }
}

export type McpScope = {
  supabase: SupabaseClient<Database>
  wsId: string
  timezone: string
  currency: string
}

/**
 * Supabase as the coach who approved the AI app, so Row Level Security applies exactly as it
 * does in the app, plus their workspace.
 */
export async function scopeFor(auth: AuthInfo | undefined): Promise<McpScope> {
  const userId = auth?.extra?.userId
  if (!auth || typeof userId !== "string") throw new Error("Not signed in to Practice.")
  const supabase = createSupabase<Database>(env.supabaseUrl, env.supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${auth.token}` } },
  })
  const { data } = await supabase
    .from("workspace_members")
    .select("workspaces(id, timezone, currency)")
    .eq("user_id", userId)
    .order("created_at")
    .limit(1)
    .maybeSingle()
  const ws = data?.workspaces as { id: string; timezone: string | null; currency: string | null } | null | undefined
  if (!ws) throw new Error("This Practice account hasn’t set up a practice yet. Finish signing up at app.ourpractice.co first.")
  const { data: plan } = await supabase.from("practice_plans").select("status").eq("workspace_id", ws.id).maybeSingle()
  if (!isLive(plan?.status)) throw new Error("Asking AI about your practice is part of Practice Pro. Go Pro at app.ourpractice.co/settings?tab=subscription, then ask again.")
  return { supabase, wsId: ws.id, timezone: ws.timezone || "Europe/London", currency: ws.currency || "GBP" }
}
