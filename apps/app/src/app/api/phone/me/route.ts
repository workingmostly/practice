import { getUser, getWorkspace } from "@/lib/dal"
import { getPlan } from "@/lib/data/plan"
import { env } from "@/lib/env"
import { getNavMeta } from "@/lib/nav-meta"
import { coachesFood, coachesNutrition, coachesTraining, toOffers } from "@/lib/offers"
import { forPhone } from "@/lib/phone"
import { PROFILE_HOST } from "@/lib/profile"

/** Who's signed in, their practice, and what's waiting on them. */
export const GET = forPhone(async () => {
  const [user, w, meta, plan] = await Promise.all([getUser(), getWorkspace(), getNavMeta(), getPlan()])
  const offers = toOffers(w.coaches)
  return {
    name: user.name, email: user.email, avatarUrl: user.avatarUrl,
    practice: w.name, logoUrl: w.logo_url, timezone: w.timezone, currency: w.currency,
    training: coachesTraining(offers), nutrition: coachesNutrition(offers), food: coachesFood(offers),
    profileUrl: w.profile_published ? `https://${PROFILE_HOST}/${w.handle}` : null,
    webUrl: env.siteUrl,
    /** Whether they pay for Practice, or were given it. */
    pro: plan.live,
    unread: Number(meta.inbox ?? 0),
  }
})
