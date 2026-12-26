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
  /** Taking clients now: a pulsing badge on the profile. */
  accepting_clients: boolean
  specialisms: string[]
  links: { label: string; url: string }[]
  /** Shown as icons under the bio, apart from the other links. */
  socials: Socials
  booking_url: string | null
  currency: string
  /** When a Practice admin checked the practice is real, or null. Shown as a tick by the name. */
  verified_at: string | null
  theme: ProfileTheme
  services: { name: string; description: string | null; price_pence: number; billing_interval: string }[]
  qualifications: PublicQualification[]
  form: { title: string; intro: string | null; fields: FormField[]; success_message: string } | null
}

/**
 * Instagram as a username, YouTube as a channel address, an email address, a phone number, and a
 * WhatsApp number (in international form, so wa.me can open the chat). Each optional.
 */
export type Socials = { instagram?: string; youtube?: string; email?: string; phone?: string; whatsapp?: string }

export const SOCIALS = ["instagram", "youtube", "email", "phone", "whatsapp"] as const

/** A phone number as people write it: digits, spaces, brackets and dashes, with an optional leading +. */
export const PHONE = /^\+?[\d\s().-]{6,24}$/

/** "+44 7700 900123" → "tel:+447700900123". */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`

/** A WhatsApp number must say its country: it starts with + (or 00), like +44 7700 900123. */
export const WHATSAPP = /^(\+|00)[1-9][\d\s().-]{6,22}$/

/** "+44 7700 900123" → "https://wa.me/447700900123", which opens a chat with that number. */
export const whatsappHref = (number: string) => `https://wa.me/${number.replace(/^00/, "").replace(/\D/g, "")}`

/** "@dan.lifts", "instagram.com/dan.lifts/" or a full link → "dan.lifts". */
export function instagramUsername(input: string) {
  const s = input.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "")
  return s.split(/[/?#]/)[0]
}

/** "@samlifts", "youtube.com/@samlifts" or a channel link → "https://www.youtube.com/…". */
export function youtubeUrl(input: string) {
  const s = input.trim()
  if (!s) return ""
  if (/^@[\w.-]+$/.test(s)) return `https://www.youtube.com/${s}`
  if (/^(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(s)) return `https://${s}`
  return s.replace(/^http:/i, "https:")
}

/** The socials as saved and shown, from what was typed: Instagram as a username, YouTube as a link, empty ones left out. */
export function tidySocials(typed: Socials): Socials {
  const spaced = (v?: string) => (v ?? "").trim().replace(/\s+/g, " ")
  return normaliseSocials({
    instagram: instagramUsername(typed.instagram ?? ""), youtube: youtubeUrl(typed.youtube ?? ""), email: (typed.email ?? "").trim(),
    phone: spaced(typed.phone), whatsapp: spaced(typed.whatsapp),
  })
}

/** "calendly.com/dan" → "https://calendly.com/dan". */
export function withHttps(link: string) {
  const s = link.trim()
  return !s || /^[a-z][a-z\d+.-]*:/i.test(s) ? s : `https://${s}`
}

/** The links behind the icons, in a fixed order, for the ones that are set. */
export function socialLinks(s: Socials) {
  return [
    s.instagram ? { kind: "instagram" as const, label: "Instagram", href: `https://www.instagram.com/${s.instagram}/` } : null,
    s.youtube ? { kind: "youtube" as const, label: "YouTube", href: s.youtube } : null,
    s.email ? { kind: "email" as const, label: "Email", href: `mailto:${s.email}` } : null,
    s.phone ? { kind: "phone" as const, label: `Call ${s.phone}`, href: telHref(s.phone) } : null,
    s.whatsapp ? { kind: "whatsapp" as const, label: "WhatsApp", href: whatsappHref(s.whatsapp) } : null,
  ].filter((x) => x !== null)
}

/** Keeps only the known keys with string values, so an odd stored value never breaks the page. */
export function normaliseSocials(v: unknown): Socials {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {}
  const out: Socials = {}
  for (const k of SOCIALS) if (typeof o[k] === "string" && o[k]) out[k] = o[k] as string
  return out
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
