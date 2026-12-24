import { emailHtml } from "@/lib/email-html"

/** Where an invite leads: the sign-in page, worded for someone new. */
export const INVITE_PATH = "/login?invited=1"

/** The email someone gets when they're let in. */
export function inviteEmail(siteUrl: string) {
  const url = `${siteUrl}${INVITE_PATH}`
  const title = "You’re invited to Practice"
  const body = "The home of your coaching business. Your clients, plans, bookings and payments, all in one place."
  const steps = [
    { title: "Sign up with this email", body: "Google works too, if it’s the same address." },
    { title: "Set up your practice", body: "Add your name, pick your link and say what you offer. It takes a few minutes." },
    { title: "Add your first client", body: "Your first two clients are free, and you don’t need a card." },
  ]
  const footer = "Not expecting this? You can ignore it."
  return {
    subject: title,
    text: `${body}\n\nCreate your account: ${url}\n\n${steps.map((s, i) => `${i + 1}. ${s.title}. ${s.body}`).join("\n")}\n\n${footer}`,
    html: emailHtml({
      siteUrl, title, body, url, footer, button: "Create your account",
      welcome: { image: "/email/invite.png", alt: "Practice on a laptop, and a coach’s profile on their phone", steps },
    }),
  }
}
