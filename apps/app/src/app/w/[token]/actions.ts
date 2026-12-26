"use server"

import { createClient as createSupabase } from "@supabase/supabase-js"
import { env } from "@/lib/env"
import { tell } from "@/lib/notify"
import type { Database, Json } from "@/lib/supabase/types"
import type { WorkoutLog } from "@/lib/workout-types"

/** A client saves a workout from their plan link. The database checks the link and how many they've logged today. */
export async function logSharedWorkout(token: string, log: WorkoutLog): Promise<{ error?: string }> {
  if (!/^[0-9a-f-]{36}$/.test(token)) return { error: "This link isn't working." }
  const entries = JSON.stringify(log.entries ?? [])
  if (entries.length > 90_000) return { error: "That workout is too big to save." }
  const supabase = createSupabase<Database>(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false } })
  const { error } = await supabase.rpc("log_shared_workout", {
    p_token: token,
    p_day_position: Math.max(0, Math.min(30, Math.trunc(Number(log.dayPosition) || 0))),
    p_day_name: String(log.dayName ?? "").slice(0, 80),
    p_started_at: new Date(log.startedAt).toString() === "Invalid Date" ? new Date().toISOString() : new Date(log.startedAt).toISOString(),
    p_entries: JSON.parse(entries) as Json,
  })
  if (error) return { error: error.message.includes("too many") ? "That's a lot of workouts for one day. Try again tomorrow." : "Couldn't save your workout. Try again." }
  tell(async (db) => {
    const { data: on } = await db.from("client_programs").select("workspace_id, clients(id, name)").eq("share_token", token).maybeSingle()
    const c = on?.clients
    return on && c && { wsId: on.workspace_id, kind: "workout", key: `workout:${token}:${log.dayPosition}:${log.startedAt}`, title: `${c.name} finished a workout`, body: String(log.dayName || "From their training plan").slice(0, 80), path: `/clients?client=${c.id}&tab=program`, phone: `clients/${c.id}` }
  })
  return {}
}
