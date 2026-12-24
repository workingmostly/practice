import { NextResponse } from "next/server"
import { sendEmail, TEAM_EMAIL } from "@/lib/email"

/**
 * The website's forms post here, through a rewrite on ourpractice.co, so they're same-origin: "Get in touch" (for gyms),
 * Careers (kind "job") and Partners (kind "partner").
 * Body: { kind, name, email, gym, link, reach, message, company }. `company` is a hidden field people never see: if a bot fills it in
 * we say thanks and send nothing.
 *
 * Sends with Resend from CONTACT_FROM (default hello@ourpractice.co) to CONTACT_TO, with Reply-To set to the sender,
 * so a reply goes straight back to them. Needs RESEND_API_KEY, and ourpractice.co verified in Resend.
 */
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "")

export async function POST(request: Request) {
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Send JSON." }, { status: 400 })
  }
  if (text(body.company, 200)) return NextResponse.json({ ok: true })

  const name = text(body.name, 120)
  const email = text(body.email, 254).toLowerCase()
  const gym = text(body.gym, 160)
  const link = text(body.link, 300)
  const reach = text(body.reach, 40)
  const message = text(body.message, 5000)
  const kind = body.kind === "job" || body.kind === "partner" ? body.kind : "gym"
  if (!name) return NextResponse.json({ error: "Please add your name." }, { status: 400 })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 })
  if (kind === "partner" && !link) return NextResponse.json({ error: "Please add your main account." }, { status: 400 })
  if (message.length < 2) return NextResponse.json({ error: "Please add a message." }, { status: 400 })

  try {
    await sendEmail({
      to: TEAM_EMAIL,
      replyTo: email,
      subject: kind === "job" ? `Marketing assistant application from ${name}` : kind === "partner" ? `Partner request from ${name}${reach ? ` (${reach} followers)` : ""}` : `Gym enquiry from ${name}${gym ? ` (${gym})` : ""}`,
      text: [`Name: ${name}`, `Email: ${email}`, gym ? `Gym: ${gym}` : null, link ? `Link: ${link}` : null, reach ? `Followers: ${reach}` : null, "", message].filter((l) => l !== null).join("\n"),
    })
  } catch (e) {
    console.error("contact:", e instanceof Error ? e.message : e)
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 502 })
  }
  return NextResponse.json({ ok: true })
}
