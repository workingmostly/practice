import "server-only"
import { cacheLife, cacheTag } from "next/cache"
import { createClient as createSupabase } from "@supabase/supabase-js"
import { normaliseSocials, type PublicProfile } from "@/lib/profile"
import { hasPro } from "@/lib/plan"
import { normaliseTheme } from "@/lib/profile-theme"
import type { Database, Tables } from "@/lib/supabase/types"
import { env } from "@/lib/env"
import { createClient } from "@/lib/supabase/server"

export const profileTag = (handle: string) => `profile:${handle.toLowerCase()}`

/** A published coach profile. Cached: nobody's session is involved, and saving the profile clears it. */
export async function getPublicProfile(handle: string): Promise<PublicProfile | null> {
  // The cache keeps what the database said; tidying happens after, so a change to the tidying
  // (a new social link, say) shows at once rather than when the cached copy expires.
  const p = (await cachedProfile(handle)) as (Omit<PublicProfile, "theme" | "qualifications"> & { theme?: Partial<PublicProfile["theme"]>; qualifications?: PublicProfile["qualifications"] }) | null
  return p ? { ...p, theme: normaliseTheme(p.theme), qualifications: p.qualifications ?? [], verified_at: p.verified_at ?? null, online: p.online ?? false, accepting_clients: p.accepting_clients ?? false, socials: normaliseSocials(p.socials) } : null
}

async function cachedProfile(handle: string) {
  "use cache"
  cacheLife("hours")
  cacheTag(profileTag(handle))
  if (!/^[a-z0-9-]{3,40}$/i.test(handle)) return null
  const supabase = createSupabase<Database>(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false } })
  const { data } = await supabase.rpc("get_public_profile", { p_handle: handle })
  return data
}

/** The coach's own domain, if their published profile is on one. Cached like the profile. */
export async function getProfileDomain(handle: string): Promise<string | null> {
  "use cache"
  cacheLife("hours")
  cacheTag(profileTag(handle))
  const supabase = createSupabase<Database>(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false } })
  const { data } = await supabase.rpc("profile_domain", { p_handle: handle })
  return data
}

/**
 * A hidden profile, for someone in that practice only, so they can see their page before publishing it.
 * Reads their session (not cached), and row-level security only returns their own practice.
 */
export async function getOwnHiddenProfile(handle: string): Promise<PublicProfile | null> {
  if (!/^[a-z0-9-]{3,40}$/i.test(handle)) return null
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims?.sub) return null
  const { data: w } = await supabase.from("workspaces").select("*").eq("handle", handle.toLowerCase()).maybeSingle()
  return w && !w.profile_published ? ownProfile(supabase, w) : null
}

/** A practice's own page as it stands now, live or not. Never cached. */
export async function ownProfile(supabase: Awaited<ReturnType<typeof createClient>>, w: Tables<"workspaces">): Promise<PublicProfile> {
  const [{ data: services }, { data: form }, { data: quals }, { data: check }, { data: plan }] = await Promise.all([
    supabase.from("services").select("name, description, price_pence, billing_interval").eq("workspace_id", w.id).eq("published", true).order("position"),
    supabase.from("intake_forms").select("title, intro, fields, success_message").eq("workspace_id", w.id).eq("published", true).maybeSingle(),
    supabase.from("qualifications").select("title, awarding_body, year, register_url, status, verified_method, reviewed_at").eq("workspace_id", w.id).eq("published", true).order("position"),
    supabase.from("identity_checks").select("status, checked_name, reviewed_at").eq("workspace_id", w.id).maybeSingle(),
    supabase.from("practice_plans").select("status").eq("workspace_id", w.id).maybeSingle(),
  ])
  return {
    name: w.name, handle: w.handle, logo_url: w.logo_url, headline: w.headline, bio: w.bio, location: w.location,
    specialisms: w.specialisms ?? [], online: w.offers_online, accepting_clients: w.accepting_clients, links: (w.links as PublicProfile["links"] | null) ?? [], socials: normaliseSocials(w.socials), booking_url: w.booking_url, currency: w.currency,
    verified_at: check?.status === "verified" && check.checked_name === w.name ? check.reviewed_at : null,
    theme: normaliseTheme({ appearance: w.profile_appearance, accent: w.profile_accent, background: w.profile_background, button_shape: w.profile_button_shape, button_fill: w.profile_button_fill, font: w.profile_font, cover_url: w.profile_cover_url, page_color: w.profile_page_color, page_pattern: w.profile_page_pattern, powered_by: w.profile_powered_by || !hasPro(plan?.status, w.unlimited) } as Partial<PublicProfile["theme"]>),
    services: (services ?? []) as PublicProfile["services"],
    qualifications: (quals ?? []).map((q) => {
      const verified = q.status === "verified"
      return { title: q.title, awarding_body: q.awarding_body, year: q.year, register_url: q.register_url, verified,
        verified_method: verified ? (q.verified_method as "register" | "certificate") : null, verified_at: verified ? q.reviewed_at : null }
    }),
    form: (form as PublicProfile["form"]) ?? null,
  }
}
