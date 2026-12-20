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
  /** Coaches online too: shown on its own, with its own icon. */
  online: boolean
  specialisms: string[]
  links: { label: string; url: string }[]
  booking_url: string | null
  currency: string
  /** When a Practice admin checked the practice is real, or null. Shown as a tick by the name. */
  verified_at: string | null
  theme: ProfileTheme
  services: { name: string; description: string | null; price_pence: number; billing_interval: string }[]
  qualifications: PublicQualification[]
  form: { title: string; intro: string | null; fields: FormField[]; success_message: string } | null
}

export const INTERVAL_LABEL: Record<string, string> = { one_off: "", week: "/week", four_weeks: "/4 weeks", month: "/mo" }

/**
 * The domains a profile can be shared on. The website serves ourpractice.co/<handle> by
 * rewriting to the app (vercel.json at the repo root). practice.pt and practice.nu are short
 * domains for the same page: set `live` once a domain is added to the site's Vercel project.
 */
export const PROFILE_DOMAINS = [
  { host: "ourpractice.co", live: true },
  { host: "practice.pt", live: false },
  { host: "practice.nu", live: false },
] as const

/** The address the app shows by default: the first domain that works. */
export const PROFILE_HOST = PROFILE_DOMAINS.find((d) => d.live)!.host

export type ProfileAddress = { host: string; url: string; live: boolean }

/** Every address a coach can share for their profile, one per domain. */
export function profileAddresses(handle: string): ProfileAddress[] {
  return PROFILE_DOMAINS.map((d) => ({ host: d.host, url: `https://${d.host}/${handle}`, live: d.live }))
}
