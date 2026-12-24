import { emailHtml } from "@/lib/email-html"

/** Where an invite leads: the sign-in page, worded for someone new. */
export const INVITE_PATH = "/login?invited=1"

/** The email someone gets when they're let in. */
export function inviteEmail(siteUrl: string) {
  const url = `${siteUrl}${INVITE_PATH}`
  const title = "You’re invited to Practice"
  const body = "Practice is one place to run your coaching: clients, training, nutrition, bookings and payments. Create your account with this email address, and you’ll be set up in a few minutes."
  const footer = "Not expecting this? You can ignore it."
  return {
    subject: title,
    text: `${body}\n\nCreate your account: ${url}\n\n${footer}`,
    html: emailHtml({ siteUrl, title, body, button: "Create your account", url, footer }),
  }
}
