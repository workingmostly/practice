import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PublicProfileView } from "@/components/profile/public-profile"
import { Skeleton } from "@/components/ui/skeleton"
import { getPublicProfile as load } from "@/lib/data/public-profile"

export async function generateMetadata({ params }: PageProps<"/p/[handle]">): Promise<Metadata> {
  const p = await load((await params).handle)
  if (!p) return { title: "Not found" }
  return {
    title: p.headline ? `${p.name}: ${p.headline}` : p.name,
    description: p.bio?.slice(0, 160) ?? p.headline ?? undefined,
    openGraph: { title: p.name, description: p.headline ?? undefined, images: p.logo_url ? [p.logo_url] : undefined },
  }
}

export default function Page({ params }: PageProps<"/p/[handle]">) {
  return (
    <main className="grid min-h-dvh bg-sidebar">
      <Suspense fallback={<div className="mx-auto grid max-w-2xl gap-4 px-5 py-10"><Skeleton className="mx-auto size-24 rounded-full" /><Skeleton className="h-40" /></div>}>
        <Profile params={params} />
      </Suspense>
    </main>
  )
}

async function Profile({ params }: { params: PageProps<"/p/[handle]">["params"] }) {
  const p = await load((await params).handle)
  if (!p) notFound()
  return <PublicProfileView p={p} />
}
