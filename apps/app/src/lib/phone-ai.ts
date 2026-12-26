import "server-only"
import { env } from "@/lib/env"
import { phoneToken } from "@/lib/phone-token"

/**
 * The AI apps a coach has let read their practice. The website asks through supabase-js, which only does this for a session
 * it holds itself. The iPhone app sends a token instead, so this asks Supabase Auth directly, as them.
 */
type Grant = { client: { id: string; name?: string | null }; granted_at: string }

const grants = (method: "GET" | "DELETE", query = "") =>
  fetch(`${env.supabaseUrl}/auth/v1/user/oauth/grants${query}`, {
    method, cache: "no-store", headers: { apikey: env.supabaseKey, authorization: `Bearer ${phoneToken()}` },
  })

/** None if it can't say, as on the web: that's what Supabase answers while signing in to other apps is switched off. */
export async function aiGrants(): Promise<Grant[]> {
  try {
    const res = await grants("GET")
    const all: unknown = res.ok ? await res.json() : []
    return Array.isArray(all) ? (all as Grant[]).filter((g) => g?.client?.id) : []
  } catch {
    return []
  }
}

/** Stops an app reading their practice. True if it has, or never could. */
export async function endAiGrant(clientId: string) {
  const res = await grants("DELETE", `?client_id=${encodeURIComponent(clientId)}`)
  return res.ok || res.status === 404
}

/** Which assistant an app is, from the name it signed up to Supabase with. */
export const assistantOf = (name: string) => (/claude/i.test(name) ? "claude" : /chatgpt|openai/i.test(name) ? "chatgpt" : null)
