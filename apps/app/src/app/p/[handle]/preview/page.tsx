import { Suspense } from "react"
import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { PublicProfileView } from "@/components/profile/public-profile"
import { Skeleton } from "@/components/ui/skeleton"
import { getScope } from "@/lib/dal"
import { ownProfile } from "@/lib/data/public-profile"
import { asPhone } from "@/lib/phone"

export const metadata: Metadata = { title: "Preview" }

/** The coach's own page inside the iPhone app, whether or not it's live. The app sends their token with it, so it's nobody else's to open. */
export default function Page({ params }: PageProps<"/p/[handle]/preview">) {
  return (
    <main className="grid min-h-dvh [@media(prefers-color-scheme:dark)]:bg-[#121110] [@media(prefers-color-scheme:dark)]:[&_[data-slot=skeleton]]:bg-white/8">
      <Suspense fallback={<div className="grid content-start gap-4 px-5 py-10"><Skeleton className="size-24 rounded-full" /><Skeleton className="h-40" /></div>}>
        <Preview params={params} />
      </Suspense>
    </main>
  )
}

async function Preview({ params }: { params: PageProps<"/p/[handle]/preview">["params"] }) {
  const { handle } = await params
  const p = await asPhone(await headers(), async () => {
    const { supabase, workspace } = await getScope()
    return workspace.handle === handle.toLowerCase() ? ownProfile(supabase, workspace) : null
  })
  if (!p) notFound()
  return <PublicProfileView p={p} trial />
}
