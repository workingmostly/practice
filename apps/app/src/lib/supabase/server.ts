import "server-only"
import { createServerClient } from "@supabase/ssr"
import { createClient as createSupabase } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import { connection } from "next/server"
import type { Database } from "./types"
import { env } from "@/lib/env"
import { phoneToken } from "@/lib/phone-token"

/** Supabase as the signed-in user. Row Level Security applies. Call inside a Suspense boundary. */
export async function createClient() {
  // Wait for a real request first. With partial prefetching, cookies() alone doesn't mark the
  // code after it as request-time, and Supabase reads the clock (Date.now) to check the session.
  await connection()
  // From the iPhone app: the session is the token it sent, and there are no cookies.
  const token = phoneToken()
  if (token) {
    return createSupabase<Database>(env.supabaseUrl, env.supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    })
  }
  const cookieStore = await cookies()
  return createServerClient<Database>(env.supabaseUrl, env.supabaseKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Server Components can't set cookies; proxy.ts refreshes the session instead.
        }
      },
    },
  })
}

/**
 * Supabase with the secret key: bypasses Row Level Security.
 * Only for webhooks, cron jobs and token storage, and never with input that hasn't been checked.
 */
export function createServiceClient() {
  if (!env.supabaseSecretKey) throw new Error("SUPABASE_SECRET_KEY is not set")
  return createSupabase<Database>(env.supabaseUrl, env.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
