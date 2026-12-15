import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

/**
 * The website's waitlist form posts here, through a rewrite on ourpractice.co, so it's same-origin.
 * Body: { email, company }. `company` is a hidden field people never see: if a bot fills it in we
 * say thanks and save nothing.
 */
export async function POST(request: Request) {
  let body: { email?: unknown; company?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Send JSON." }, { status: 400 })
  }
  if (typeof body.company === "string" && body.company.trim()) return NextResponse.json({ ok: true })

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 })
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc("join_waitlist", { p_email: email })
  if (error) {
    console.error("waitlist", error.message)
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
