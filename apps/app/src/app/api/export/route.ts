import { getScope } from "@/lib/dal"

const TABLES = [
  "clients", "programs", "program_days", "program_exercises", "nutrition_plans", "client_programs", "client_nutrition",
  "events", "check_ins", "content_items", "content_shares", "content_folders", "content_folder_items", "content_folder_shares", "inbox_items", "intake_forms", "services", "invoices", "workout_logs", "nutrition_logs", "nutrition_notes", "own_supplements", "supplement_stacks", "client_supplements", "waivers", "signed_waivers", "referral_rewards",
] as const

/** Everything in the coach's business as one JSON file. Integration secrets are never included. */
export async function GET() {
  const { supabase, wsId, workspace } = await getScope()
  const out: Record<string, unknown> = {
    exported_at: new Date().toISOString(),
    workspace: { ...workspace, role: undefined },
  }
  for (const t of TABLES) {
    const { data } = await supabase.from(t).select("*").eq("workspace_id", wsId)
    out[t] = data ?? []
  }
  const { data: integrations } = await supabase.from("integrations").select("provider, status, account_label, scopes, settings, updated_at").eq("workspace_id", wsId)
  out.integrations = integrations ?? []
  const day = new Date().toISOString().slice(0, 10)
  return new Response(JSON.stringify(out, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="practice-${workspace.handle}-${day}.json"`,
      "cache-control": "no-store",
    },
  })
}
