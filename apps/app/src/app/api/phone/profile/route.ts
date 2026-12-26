import { saveProfilePart, setProfileServices, setPublished, type ProfileInput } from "@/app/(app)/profile/actions"
import { getProfileEditor } from "@/lib/data/profile"
import { formatMoney } from "@/lib/format"
import { toOffers } from "@/lib/offers"
import { bodyOf, check, forPhone, ownersOnly, unknownChange } from "@/lib/phone"
import { INTERVAL_LABEL, normaliseSocials, PROFILE_HOST, tidySocials, withHttps } from "@/lib/profile"
import { MAX_TAGS, tagGroupsFor } from "@/lib/profile-tags"

/** The coach's public page and the enquiry form on it. Its design, qualifications and address are changed on the web. */
export const GET = forPhone(async () => {
  const { workspace: w, services, intake: f, identity } = await getProfileEditor()
  return {
    published: w.profile_published, url: `https://${PROFILE_HOST}/${w.handle}`,
    name: w.name, logoUrl: w.logo_url, headline: w.headline, bio: w.bio, location: w.location,
    online: w.offers_online, accepting: w.accepting_clients, tags: w.specialisms ?? [], tagGroups: tagGroupsFor(toOffers(w.coaches)), mostTags: MAX_TAGS,
    // The tick by the name, and where asking for it has got to.
    check: { status: identity.status, evidence: identity.evidence, askedAt: identity.requestedAt, checkedAt: identity.reviewedAt, note: identity.note },
    // Set up in Billing. Here they're only shown or not.
    services: services.map((s) => ({ id: s.id, name: s.name, price: `${formatMoney(s.price_pence, w.currency)}${INTERVAL_LABEL[s.billing_interval] ?? ""}`, on: s.published })),
    bookingUrl: w.booking_url, socials: normaliseSocials(w.socials), links: (w.links as { label: string; url: string }[] | null) ?? [],
    form: { on: f.published, title: f.title, intro: f.intro, thanks: f.success_message, questions: f.fields.map((q) => ({ ...q, options: q.options ?? [] })) },
  }
})

type Link = { label?: unknown; url?: unknown }
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null)
/** What each part is called on a practice, and how what was typed is tidied. Anything that's the wrong shape is refused when it's saved. */
const PARTS: Record<string, (v: unknown) => object> = {
  name: (v) => ({ name: text(v) ?? "" }),
  headline: (v) => ({ headline: text(v) }),
  bio: (v) => ({ bio: text(v) }),
  location: (v) => ({ location: text(v) }),
  online: (v) => ({ offers_online: v }),
  accepting: (v) => ({ accepting_clients: v }),
  tags: (v) => ({ specialisms: v }),
  bookingUrl: (v) => ({ booking_url: withHttps(text(v) ?? "") || null }),
  socials: (v) => ({ socials: tidySocials(normaliseSocials(v)) }),
  links: (v) => ({
    links: (Array.isArray(v) ? (v as Link[]) : []).map((l) => ({ label: text(l?.label) ?? "", url: withHttps(text(l?.url) ?? "") })).filter((l) => l.label || l.url),
  }),
}

/** Any of the parts, leaving the others alone. `showing` is the ids of the services on it. */
export const PATCH = forPhone(async (req) => {
  await ownersOnly()
  const body = await bodyOf(req)
  const parts = Object.keys(PARTS).filter((k) => k in body)
  if (!parts.length && !("showing" in body) && typeof body.published !== "boolean" && body.logoUrl !== null) throw unknownChange()
  const part = Object.assign({}, ...parts.map((k) => PARTS[k](body[k])), body.logoUrl === null ? { logo_url: null } : {}) as Partial<ProfileInput>
  if (Object.keys(part).length) check(await saveProfilePart(part))
  if ("showing" in body) check(await setProfileServices(body.showing as string[]))
  if (typeof body.published === "boolean") check(await setPublished(body.published))
})
