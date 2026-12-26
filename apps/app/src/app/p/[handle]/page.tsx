import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PublicProfileView } from "@/components/profile/public-profile"
import { ProfileQr } from "@/components/profile/profile-qr"
import { Skeleton } from "@/components/ui/skeleton"
import Link from "next/link"
import { PROFILE_HOST } from "@/lib/profile"
import { getOwnHiddenProfile, getProfileDomain, getPublicProfile as load } from "@/lib/data/public-profile"

const APP_ORIGIN = "https://app.ourpractice.co"

export async function generateMetadata({ params }: PageProps<"/p/[handle]">): Promise<Metadata> {
  const p = await load((await params).handle)
  if (!p) return { title: "Not found" }
  const domain = await getProfileDomain(p.handle)
  return {
    // The coach's own page: their name alone in the tab, not "· Practice".
    title: { absolute: p.headline ? `${p.name}: ${p.headline}` : p.name },
    // Absolute, because ourpractice.co/<handle> is the app's page served from the website's domain,
    // where a relative /icon.svg would ask the website for an icon it doesn't have.
    icons: { icon: { url: `${APP_ORIGIN}/icon.svg`, type: "image/svg+xml" }, apple: `${APP_ORIGIN}/apple-icon.png` },
    // One address for search engines, wherever it was opened.
    alternates: { canonical: domain ? `https://${domain}` : `https://${PROFILE_HOST}/${p.handle}` },
    description: p.bio?.slice(0, 160) ?? p.headline ?? undefined,
    openGraph: { title: p.name, description: p.headline ?? undefined, images: p.logo_url ? [p.logo_url] : undefined },
  }
}

export default function Page({ params }: PageProps<"/p/[handle]">) {
  return (
    <main className="grid min-h-dvh [@media(prefers-color-scheme:dark)]:bg-[#121110] [@media(prefers-color-scheme:dark)]:[&_[data-slot=skeleton]]:bg-white/8">
      <Suspense fallback={<div className="mx-auto grid max-w-2xl gap-4 px-5 py-10"><Skeleton className="mx-auto size-24 rounded-full" /><Skeleton className="h-40" /></div>}>
        <Profile params={params} />
      </Suspense>
    </main>
  )
}

async function Profile({ params }: { params: PageProps<"/p/[handle]">["params"] }) {
  const { handle } = await params
  const p = await load(handle)
  if (p) return <PublicProfileView p={p} corner={<ProfileQr address={(await getProfileDomain(p.handle)) ?? `${PROFILE_HOST}/${p.handle}`} />} />
  // Not published: its own practice can still look at it.
  const own = await getOwnHiddenProfile(handle)
  if (!own) notFound()
  return (
    <>
      <div className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-[#111] px-4 py-2 text-center text-[13px] text-white">
        Only you can see this: your profile is hidden.
        <Link href="/profile" className="font-medium underline underline-offset-2">Publish it</Link>
      </div>
      <PublicProfileView p={own} corner={<ProfileQr address={`${PROFILE_HOST}/${own.handle}`} />} />
    </>
  )
}
