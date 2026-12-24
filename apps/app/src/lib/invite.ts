import { emailHtml } from "@/lib/email-html"

/** Where an invite leads: the sign-in page, worded for someone new. */
export const INVITE_PATH = "/login?invited=1"

const SET_UP = { title: "Set up your practice", body: "Add your name, pick your link and say what you offer. It takes a few minutes." }
const FIRST_CLIENT = { title: "Add your first client", body: "Your first two clients are free, and you don’t need a card." }

/** The email someone gets when they're invited and haven't signed up. From Will by name, so it reads as an invite rather than marketing. */
export function inviteEmail(siteUrl: string) {
  const email = welcome(siteUrl, {
    title: "You’re invited to Practice", path: INVITE_PATH, button: "Create your account", footer: "Not expecting this? You can ignore it.",
    steps: [{ title: "Sign up with this email", body: "Google works too, if it’s the same address." }, SET_UP, FIRST_CLIENT],
  })
  return { ...email, fromName: "Will at Practice", subject: "Will’s invited you to try Practice" }
}

/** The email someone on the waitlist gets when they're let in. They already have an account. */
export function approvedEmail(siteUrl: string) {
  return welcome(siteUrl, {
    title: "It’s your turn on Practice", path: "/login", button: "Set up your practice", footer: "You’re getting this because you signed up to Practice.",
    steps: [{ title: "Sign in", body: "The same way you signed up, with this email address." }, SET_UP, FIRST_CLIENT],
  })
}

function welcome(siteUrl: string, { title, path, button, footer, steps }: { title: string; path: string; button: string; footer: string; steps: { title: string; body: string }[] }) {
  const url = `${siteUrl}${path}`
  const body = "The home of your coaching business. Your clients, plans, bookings and payments, all in one place."
  return {
    subject: title,
    text: `${body}\n\n${button}: ${url}\n\n${steps.map((s, i) => `${i + 1}. ${s.title}. ${s.body}`).join("\n")}\n\n${footer}`,
    html: emailHtml({
      siteUrl, title, body, url, footer, button,
      welcome: { image: "/email/invite.png", alt: "Practice on a laptop, and a coach’s profile on their phone", steps },
    }),
  }
}
