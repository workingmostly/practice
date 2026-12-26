import { connection, NextResponse, type NextRequest } from "next/server"
import { revalidatePath } from "next/cache"
import { getScope } from "@/lib/dal"
import { env } from "@/lib/env"
import { GOOGLE_STATE_COOKIE, googleConfigured, safeNext } from "@/lib/google"
import { connectGoogle } from "@/lib/google-calendar"
import { APP_STATE, backToApp } from "@/lib/phone-link"

// Long enough for the first sync of a busy calendar.
export const maxDuration = 60

/** Google sends the coach back here: check it's the same request, keep the tokens in Vault, go back. */
export async function GET(req: NextRequest) {
  await connection()
  const p = req.nextUrl.searchParams
  // It began in the iPhone app, which checks it's the same request and finishes it: see /api/phone/google.
  if (p.get("state")?.startsWith(APP_STATE)) return backToApp(p)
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

  const result = await connectGoogle(wsId, code)
  if (result === "connected") revalidatePath("/", "layout")
  return back(result)
}
