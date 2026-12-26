import "server-only"
import { getScope } from "@/lib/dal"
import { googleConfigured } from "@/lib/google"

/** How Google Calendar stands, for the app. `ended`: Google stopped sharing it, so it needs connecting again. */
export async function googleStanding() {
  const { supabase, wsId, workspace } = await getScope()
  const { data, error } = await supabase.from("integrations").select("status, account_label").eq("workspace_id", wsId).eq("provider", "google").maybeSingle()
  if (error) throw error
  const state = data?.status === "connected" ? "on" as const : data?.status === "error" ? "ended" as const : "off" as const
  return { state, account: state === "off" ? null : data?.account_label || null, owner: workspace.role === "owner", available: googleConfigured() }
}
