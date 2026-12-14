import { NextResponse, type NextRequest } from "next/server"
import type { EmailOtpType } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"
import { safeNext } from "@/lib/safe-next"

/**
 * The link in the sign-in email lands here. Two shapes arrive:
 * - ?token_hash=…&type=email from Practice's own email template (works in any browser);
 * - ?code=… from Supabase's default email, which must be opened in the browser that asked for it.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const tokenHash = searchParams.get("token_hash")
  const code = searchParams.get("code")
  const type = (searchParams.get("type") ?? "email") as EmailOtpType
  const next = safeNext(searchParams.get("next"))
  const supabase = await createClient()

  if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
    if (!error) return NextResponse.redirect(`${origin}${next}`)
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(`${origin}${next}`)
  }
  return NextResponse.redirect(`${origin}/login?error=link`)
}
