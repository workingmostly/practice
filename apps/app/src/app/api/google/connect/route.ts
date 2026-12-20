import { randomBytes } from "node:crypto"
import { connection, NextResponse, type NextRequest } from "next/server"
import { getScope } from "@/lib/dal"
import { env } from "@/lib/env"
import { GOOGLE_STATE_COOKIE, googleAuthUrl, googleConfigured, safeNext } from "@/lib/google"

/** Starts connecting Google: off to Google's sign-in, then back to /api/google/callback. */
export async function GET(req: NextRequest) {
  await connection()
  const next = safeNext(req.nextUrl.searchParams.get("next"))
  const back = (result: string) => {
    const u = new URL(next, env.siteUrl)
    u.searchParams.set("google", result)
    return NextResponse.redirect(u)
  }
  if (!googleConfigured()) return back("unavailable")
  const { workspace, wsId } = await getScope()
  if (workspace.role !== "owner") return back("owner")

  // A one-off state, tied to this browser and this workspace, so the callback can't be forged.
  const state = randomBytes(24).toString("base64url")
  const res = NextResponse.redirect(googleAuthUrl(state))
  res.cookies.set(GOOGLE_STATE_COOKIE, JSON.stringify({ state, ws: wsId, next }), {
    httpOnly: true,
    secure: env.siteUrl.startsWith("https://"),
    sameSite: "lax",
    path: "/api/google",
    maxAge: 600,
  })
  return res
}
