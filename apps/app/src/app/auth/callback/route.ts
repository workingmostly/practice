import { NextResponse, type NextRequest } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { safeNext } from "@/lib/safe-next"

/** Google and Apple send the coach back here with a one-time code, which becomes a session. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get("code")
  const next = safeNext(searchParams.get("next"))
  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(`${origin}${next}`)
  }
  // Practice is invite-only: a Google or Apple account that's new to Practice is refused by the database.
  const refused = /saving new user/i.test(searchParams.get("error_description") ?? "")
  return NextResponse.redirect(`${origin}/login?error=${refused ? "invite" : "oauth"}`)
}
