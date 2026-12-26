import { getUser, getWorkspace } from "@/lib/dal"
import { getPlan } from "@/lib/data/plan"
import { getVerifiedAt } from "@/lib/data/profile"
import { env } from "@/lib/env"
import { getNavMeta } from "@/lib/nav-meta"
import { coachesFood, coachesNutrition, coachesTraining, toOffers } from "@/lib/offers"
import { forPhone } from "@/lib/phone"
import { PROFILE_HOST } from "@/lib/profile"

/** Who's signed in, their practice, and what's waiting on them. */
export const GET = forPhone(async () => {
  const [user, w, meta, plan, verifiedAt] = await Promise.all([getUser(), getWorkspace(), getNavMeta(), getPlan(), getVerifiedAt()])
  const offers = toOffers(w.coaches)
  return {
    name: user.name, email: user.email, avatarUrl: user.avatarUrl,
    practice: w.name, logoUrl: w.logo_url, timezone: w.timezone, currency: w.currency,
    training: coachesTraining(offers), nutrition: coachesNutrition(offers), food: coachesFood(offers),
    profileUrl: w.profile_published ? `https://${PROFILE_HOST}/${w.handle}` : null,
    webUrl: env.siteUrl,
    /** Whether they pay for Practice, or were given it. */
    pro: plan.live,
    /** The marks beside their name: here early, and checked by Practice (with when). */
    founder: w.founder,
    verifiedAt: verifiedAt ? new Date(verifiedAt).toISOString() : null,
    unread: Number(meta.inbox ?? 0),
  }
})
