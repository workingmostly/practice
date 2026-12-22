import "server-only"
import { createClient } from "@supabase/supabase-js"
import { env } from "@/lib/env"
import type { Database } from "./types"

/** Supabase as nobody in particular, for pages opened from a private link. */
export const publicSupabase = () => createClient<Database>(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false } })
