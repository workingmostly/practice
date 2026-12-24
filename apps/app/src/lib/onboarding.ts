import { z } from "zod"

/** The first-run steps, in order. "practice" creates it, so there's no going back to that one. */
export const STEPS = ["practice", "coaching", "apps", "switch", "client", "done"] as const
export type StepKey = (typeof STEPS)[number]

export const stepHref = (s: StepKey) => `/onboarding?step=${s}`

/** One box for how to reach a client: an email address, or otherwise a WhatsApp number. */
export function readContact(value: string): { fields: Record<string, string> } | { error: string } {
  const v = value.trim()
  if (!v) return { fields: {} }
  if (v.includes("@")) return z.email().safeParse(v).success ? { fields: { email: v, preferred_contact: "email" } } : { error: "That email doesn't look right." }
  return /^\+?[\d\s().-]+$/.test(v) && v.replace(/\D/g, "").length >= 7
    ? { fields: { phone: v, contact_handle: v, preferred_contact: "whatsapp" } }
    : { error: "That doesn't look like a phone number or email." }
}
