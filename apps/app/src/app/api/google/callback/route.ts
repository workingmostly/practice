import { connection, NextResponse, type NextRequest } from "next/server"
import { revalidatePath } from "next/cache"
import { getScope } from "@/lib/dal"
import { env } from "@/lib/env"
import { GOOGLE_STATE_COOKIE, emailFromIdToken, exchangeGoogleCode, googleConfigured, safeNext } from "@/lib/google"
import { startGoogleSync } from "@/lib/google-calendar"
import { createServiceClient } from "@/lib/supabase/server"

// Long enough for the first sync of a busy calendar.
export const maxDuration = 60

/** Google sends the coach back here: check it's the same request, keep the tokens in Vault, go back. */
export async function GET(req: NextRequest) {
  await connection()
  const p = req.nextUrl.searchParams
  let saved: { state?: string; ws?: string; next?: string } = {}
  try {
    saved = JSON.parse(req.cookies.get(GOOGLE_STATE_COOKIE)?.value ?? "{}")
  } catch {}
  const next = safeNext(saved.next ?? null)
  const back = (result: string) => {
    const u = new URL(next, env.siteUrl)
    u.searchParams.set("google", result)
    const res = NextResponse.redirect(u)
    res.cookies.delete({ name: GOOGLE_STATE_COOKIE, path: "/api/google" })
    return res
  }

  if (!googleConfigured()) return back("unavailable")
  if (p.get("error")) return back("cancelled")
  const code = p.get("code")
  if (!code || !saved.state || p.get("state") !== saved.state) return back("failed")

  const { workspace, wsId } = await getScope()
  if (wsId !== saved.ws || workspace.role !== "owner") return back("failed")

  let email: string | null = null
  try {
    const t = await exchangeGoogleCode(code)
    if (!t.refresh_token) return back("failed")
    const scopes = t.scope.split(" ")
    if (!scopes.includes("https://www.googleapis.com/auth/calendar.events")) return back("calendar")
    const payload = JSON.stringify({
      refresh_token: t.refresh_token,
      access_token: t.access_token,
      expires_at: Date.now() + t.expires_in * 1000,
    })
    email = emailFromIdToken(t.id_token)
    const { error } = await createServiceClient().rpc("store_integration_secret", {
      p_workspace: wsId, p_provider: "google", p_secret: payload, p_label: email ?? "", p_scopes: scopes,
    })
    if (error) throw error
  } catch (e) {
    console.error("Google connect failed", e)
    return back("failed")
  }
  // Their events are there when they land back in Practice. If this fails, opening the calendar tries again.
  await startGoogleSync(wsId, email).catch((e) => console.error("First Google sync failed", e))
  revalidatePath("/", "layout")
  return back("connected")
}
