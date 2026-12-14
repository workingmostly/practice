/** The shape get_public_profile() returns, shared by the public page and the editor's preview. */
export type FormField = { id: string; label: string; type: "short" | "long" | "email" | "phone" | "select"; required: boolean; options?: string[] }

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
  services: { name: string; description: string | null; price_pence: number; billing_interval: string }[]
  form: { title: string; intro: string | null; fields: FormField[]; success_message: string } | null
}

export const INTERVAL_LABEL: Record<string, string> = { one_off: "", week: "/week", four_weeks: "/4 weeks", month: "/month" }

export const PROFILE_HOST = "ourpractice.co"
