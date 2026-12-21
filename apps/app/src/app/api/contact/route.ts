import { NextResponse } from "next/server"

/**
 * The website's "Get in touch" form (for gyms) posts here, through a rewrite on ourpractice.co, so it's same-origin.
 * Body: { name, email, gym, message, company }. `company` is a hidden field people never see: if a bot fills it in
 * we say thanks and send nothing.
 *
 * Sends with Resend from CONTACT_FROM (default hello@ourpractice.co) to CONTACT_TO, with Reply-To set to the sender,
 * so a reply goes straight back to them. Needs RESEND_API_KEY, and ourpractice.co verified in Resend.
 */
const FROM = process.env.CONTACT_FROM || "Practice <hello@ourpractice.co>"
const TO = process.env.CONTACT_TO || "williamanthonygreen@gmail.com"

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
  const message = text(body.message, 5000)
  if (!name) return NextResponse.json({ error: "Please add your name." }, { status: 400 })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 })
  if (message.length < 2) return NextResponse.json({ error: "Please add a message." }, { status: 400 })

  const key = process.env.RESEND_API_KEY
  if (!key) {
    console.error("contact: RESEND_API_KEY is not set")
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 })
  }

  // one line, so a name can't add headers or break the subject
  const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ")
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM,
      to: [TO],
      reply_to: email,
      subject: oneLine(`Gym enquiry from ${name}${gym ? ` (${gym})` : ""}`),
      text: [`Name: ${name}`, `Email: ${email}`, gym ? `Gym: ${gym}` : null, "", message].filter((l) => l !== null).join("\n"),
    }),
  })
  if (!res.ok) {
    console.error("contact: resend", res.status, await res.text().catch(() => ""))
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 502 })
  }
  return NextResponse.json({ ok: true })
}
