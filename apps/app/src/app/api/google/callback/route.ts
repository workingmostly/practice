import { connection, NextResponse, type NextRequest } from "next/server"
import { revalidatePath } from "next/cache"
import { getScope } from "@/lib/dal"
import { env } from "@/lib/env"
import { GOOGLE_STATE_COOKIE, emailFromIdToken, exchangeGoogleCode, googleConfigured, safeNext } from "@/lib/google"
import { createServiceClient } from "@/lib/supabase/server"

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
    const { error } = await createServiceClient().rpc("store_integration_secret", {
      p_workspace: wsId, p_provider: "google", p_secret: payload, p_label: emailFromIdToken(t.id_token) ?? "", p_scopes: scopes,
    })
    if (error) throw error
  } catch (e) {
    console.error("Google connect failed", e)
    return back("failed")
  }
  revalidatePath("/", "layout")
  return back("connected")
}
