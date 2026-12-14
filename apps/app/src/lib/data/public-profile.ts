import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import { createClient as createSupabase } from "@supabase/supabase-js"
import type { PublicProfile } from "@/lib/profile"
import type { Database } from "@/lib/supabase/types"
import { env } from "@/lib/env"

export const profileTag = (handle: string) => `profile:${handle.toLowerCase()}`

/** A published coach profile. Cached: nobody's session is involved, and saving the profile clears it. */
export async function getPublicProfile(handle: string): Promise<PublicProfile | null> {
  "use cache"
  cacheLife("hours")
  cacheTag(profileTag(handle))
  if (!/^[a-z0-9-]{3,40}$/i.test(handle)) return null
  const supabase = createSupabase<Database>(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false } })
  const { data } = await supabase.rpc("get_public_profile", { p_handle: handle })
  return (data as PublicProfile | null) ?? null
}
