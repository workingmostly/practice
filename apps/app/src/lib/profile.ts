import type { ProfileTheme } from "./profile-theme"

/** The shape get_public_profile() returns, shared by the public page and the editor's preview. */
export type FormField = { id: string; label: string; type: "short" | "long" | "email" | "phone" | "select"; required: boolean; options?: string[] }

/** A qualification as the public page shows it. Never the certificate file or number. */
export type PublicQualification = {
  title: string
  awarding_body: string
  year: number | null
  register_url: string | null
  verified: boolean
  verified_method: "register" | "certificate" | null
  verified_at: string | null
}

export type PublicProfile = {
  name: string
  handle: string
  logo_url: string | null
  headline: string | null
  bio: string | null
  location: string | null
  specialisms: string[]
  links: { label: string; url: string }[]
  booking_url: string | null
  currency: string
  theme: ProfileTheme
  services: { name: string; description: string | null; price_pence: number; billing_interval: string }[]
  qualifications: PublicQualification[]
  form: { title: string; intro: string | null; fields: FormField[]; success_message: string } | null
}

export const INTERVAL_LABEL: Record<string, string> = { one_off: "", week: "/week", four_weeks: "/4 weeks", month: "/month" }

/** The website serves profiles at ourpractice.co/<handle> by rewriting to the app (vercel.json at the repo root). */
export const PROFILE_HOST = "ourpractice.co"
/** The app serves them itself at app.ourpractice.co/p/<handle>. */
export const APP_HOST = "app.ourpractice.co"

export type ProfileAddress = { label: string; description: string; url: string }

/** Every address a coach can share for their profile, the short one first. */
export function profileAddresses(handle: string, opts: { form: boolean }): ProfileAddress[] {
  const list: ProfileAddress[] = [
    { label: "Short link", description: "The one to share: your Instagram bio, email signature, business card.", url: `https://${PROFILE_HOST}/${handle}` },
    { label: "App link", description: "The same page, served by the app.", url: `https://${APP_HOST}/p/${handle}` },
  ]
  if (opts.form) {
    list.push({ label: "Enquiry form", description: "Opens your profile at the enquiry form.", url: `https://${PROFILE_HOST}/${handle}#enquire` })
  }
  return list
}
