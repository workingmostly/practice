import { NextResponse, type NextRequest } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { backToApp } from "@/lib/phone-link"
import { safeNext } from "@/lib/safe-next"

/** Google and Apple send the coach back here with a one-time code, which becomes a session. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  // Signing in to the iPhone app: only it can use the code, with the other half it kept.
  if (searchParams.has("app")) return backToApp(searchParams)
  const code = searchParams.get("code")
  const next = safeNext(searchParams.get("next"))
  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(`${origin}${next}`)
  }
  return NextResponse.redirect(`${origin}/login?error=oauth`)
}
