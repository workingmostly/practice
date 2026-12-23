/** Shared option lists and helpers for clients. Safe to import on the client and the server. */

export const STATUSES = [
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
  { value: "lead", label: "Lead" },
  { value: "archived", label: "Archived" },
] as const

/** Common coaching goals, offered as presets. Coaches can add their own too. */
export const GOAL_PRESETS = [
  "Lose fat",
  "Build muscle",
  "Get stronger",
  "Improve fitness",
  "Run a race",
  "Improve mobility",
  "Sports performance",
  "Return from injury",
  "Pre and postnatal",
  "Healthy habits",
  "Confidence in the gym",
  "General health",
] as const

export const MAX_GOALS = 10
export const MAX_GOAL_LENGTH = 60

/** App icons that are white, so they need an edge to stand off a white page. */
export const LIGHT_ICONS = new Set(["/icons/cronometer.png", "/icons/typeform.png"])

export const TRAINING_APPS = [
  { value: "strong", label: "Strong", icon: "/icons/strong.png" },
  { value: "hevy", label: "Hevy", icon: "/icons/hevy.png" },
  { value: "garmin", label: "Garmin", icon: "/icons/garmin.png" },
  { value: "other", label: "Other", icon: null },
  { value: "none", label: "None", icon: null },
] as const

export const NUTRITION_APPS = [
  { value: "myfitnesspal", label: "MyFitnessPal", icon: "/icons/myfitnesspal.png" },
  // "macro" is MacroFactor: kept as it was so existing clients don't change. Macro (usemacro.app) is "usemacro".
  { value: "macro", label: "MacroFactor", icon: "/icons/macrofactor.png" },
  { value: "usemacro", label: "Macro", icon: "/icons/usemacro.png" },
  { value: "cronometer", label: "Cronometer", icon: "/icons/cronometer.png" },
  { value: "other", label: "Other", icon: null },
  { value: "none", label: "None", icon: null },
] as const

/** The apps a practice can say it works with: every real one above. */
export const KNOWN_APPS = new Set<string>([...TRAINING_APPS, ...NUTRITION_APPS].map((a) => a.value).filter((v) => v !== "other" && v !== "none"))

export const CONTACT_METHODS = [
  { value: "whatsapp", label: "WhatsApp", placeholder: "+44 7700 900123" },
  { value: "email", label: "Email", placeholder: "name@example.com" },
  { value: "phone", label: "Phone", placeholder: "+44 7700 900123" },
  { value: "sms", label: "Text message", placeholder: "+44 7700 900123" },
  { value: "instagram", label: "Instagram", placeholder: "@handle" },
] as const

export function labelOf(list: readonly { value: string; label: string }[], value: string | null | undefined) {
  return list.find((o) => o.value === value)?.label ?? null
}

export function appOf(list: readonly { value: string; label: string; icon: string | null }[], value: string | null | undefined) {
  return list.find((o) => o.value === value) ?? null
}

/** A link that opens the client's preferred way of being contacted. */
export function contactHref(method: string | null, handle: string | null, email?: string | null, phone?: string | null) {
  const value = (handle || (method === "email" ? email : phone) || "").trim()
  if (!method || !value) return email ? `mailto:${email}` : null
  const digits = value.replace(/[^\d+]/g, "").replace(/^\+/, "")
  switch (method) {
    case "whatsapp": return digits ? `https://wa.me/${digits}` : null
    case "email": return `mailto:${value}`
    case "phone": return `tel:${value.replace(/\s/g, "")}`
    case "sms": return `sms:${value.replace(/\s/g, "")}`
    case "instagram": return `https://instagram.com/${value.replace(/^@/, "")}`
    default: return null
  }
}

export type ContactDetails = { preferred_contact: string | null; contact_handle: string | null; email: string | null; phone: string | null }

/**
 * A link that opens a message to the client with the text already written, for the coach to send. Null
 * where that isn't possible: Instagram and phone calls can't be given a message, so copy it instead.
 */
export function messageHref(c: ContactDetails, subject: string, text: string): { href: string; label: string; method: string } | null {
  const href = contactHref(c.preferred_contact, c.contact_handle, c.email, c.phone)
  const body = encodeURIComponent(text)
  if (href?.startsWith("https://wa.me/")) return { href: `${href}?text=${body}`, label: "WhatsApp", method: "whatsapp" }
  if (href?.startsWith("mailto:")) return { href: `${href}?subject=${encodeURIComponent(subject)}&body=${body}`, label: "email", method: "email" }
  if (href?.startsWith("sms:")) return { href: `${href}?&body=${body}`, label: "text message", method: "sms" }
  return null
}
