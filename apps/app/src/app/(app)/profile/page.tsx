import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { PageBody, PageHeader } from "@/components/page-header"
import { IntakeFormEditor } from "@/components/profile/intake-form-editor"
import { ProfileEditor } from "@/components/profile/profile-editor"
import { Skeleton } from "@/components/ui/skeleton"
import { getOwnDomain, getPlan } from "@/lib/data/plan"
import { getProfileEditor } from "@/lib/data/profile"
import { toOffers } from "@/lib/offers"
import { normaliseSocials } from "@/lib/profile"
import { normaliseTheme } from "@/lib/profile-theme"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Profile" }

export default function Page({ searchParams }: PageProps<"/profile">) {
  return (
    <Suspense fallback={<><PageHeader title="Profile" /><PageBody><Skeleton className="h-[600px] rounded-xl" /></PageBody></>}>
      <Profile searchParams={searchParams} />
    </Suspense>
  )
}

async function Profile({ searchParams }: { searchParams: PageProps<"/profile">["searchParams"] }) {
  const { tab: asked } = await searchParams
  const tab = asked === "form" ? "form" : "profile"
  const { workspace: ws, services, intake, qualifications, identity } = await getProfileEditor()
  const [plan, domain] = await Promise.all([getPlan(), getOwnDomain()])
  const theme = normaliseTheme({ accent: ws.profile_accent, background: ws.profile_background, button_shape: ws.profile_button_shape, button_fill: ws.profile_button_fill, font: ws.profile_font, cover_url: ws.profile_cover_url, page_color: ws.profile_page_color, page_pattern: ws.profile_page_pattern, powered_by: ws.profile_powered_by })
  return (
    <>
      <PageHeader title="Profile" description="Your public page and the enquiry form on it.">
        <nav className="flex gap-5 px-4 sm:px-6">
          {[{ v: "profile", l: "Public page" }, { v: "form", l: "Enquiry form" }].map((t) => (
            <Link key={t.v} href={t.v === "form" ? "/profile?tab=form" : "/profile"} className={cn("-mb-px border-b-2 py-2.5 text-sm font-medium", tab === t.v ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
              {t.l}
            </Link>
          ))}
        </nav>
      </PageHeader>
      <PageBody>
        {tab === "form" ? (
          <IntakeFormEditor
            handle={ws.handle}
            initial={intake}
            profile={{
              name: ws.name, handle: ws.handle, logo_url: ws.logo_url, headline: ws.headline, bio: ws.bio, location: ws.location,
              specialisms: ws.specialisms ?? [], online: ws.offers_online, accepting_clients: ws.accepting_clients,
              links: (ws.links as { label: string; url: string }[] | null) ?? [], socials: normaliseSocials(ws.socials), booking_url: ws.booking_url, currency: ws.currency,
              verified_at: identity.status === "verified" ? identity.reviewedAt : null,
              theme: { ...theme, powered_by: theme.powered_by || !plan.live },
              services: services.filter((s) => s.published).map((s) => ({ name: s.name, description: s.description, price_pence: s.price_pence, billing_interval: s.billing_interval })),
              qualifications: qualifications.filter((q) => q.published && q.title.trim()).map((q) => {
                const verified = q.status === "verified"
                return { title: q.title, awarding_body: q.awarding_body, year: q.year, register_url: q.register_url, verified, verified_method: verified ? (q.verified_method as "register" | "certificate") : null, verified_at: verified ? q.reviewed_at : null }
              }),
              form: null,
            }}
          />
        ) : (
          <ProfileEditor
            handle={ws.handle}
            currency={ws.currency}
            published={ws.profile_published}
            services={services}
            qualifications={qualifications}
            identity={identity}
            offers={toOffers(ws.offers)}
            theme={theme}
            plan={plan}
            domain={domain}
            design={asked === "design"}
            form={intake.published ? { title: intake.title, intro: intake.intro ?? null, success_message: intake.success_message, fields: intake.fields as never } : null}
            basics={{
              name: ws.name, headline: ws.headline ?? "", bio: ws.bio ?? "", location: ws.location ?? "", online: ws.offers_online, accepting: ws.accepting_clients, specialisms: ws.specialisms,
              links: (ws.links as { label: string; url: string }[] | null) ?? [], booking_url: ws.booking_url ?? "", logo_url: ws.logo_url ?? "",
              socials: { instagram: "", youtube: "", email: "", phone: "", whatsapp: "", ...normaliseSocials(ws.socials) },
            }}
          />
        )}
      </PageBody>
    </>
  )
}
