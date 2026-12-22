import { Suspense } from "react"
import type { Metadata } from "next"
import { ContentLibrary } from "@/components/content/content-library"
import { PageHeader } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { getLibrary } from "@/lib/data/content"

export const metadata: Metadata = { title: "Content" }

export default function Page() {
  return (
    <>
      <PageHeader title="Content" description="Videos, guides and links to share with clients." />
      <Suspense fallback={<div className="grid gap-4 p-6 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="aspect-video rounded-xl" />)}</div>}>
        <Library />
      </Suspense>
    </>
  )
}

async function Library() {
  return <ContentLibrary {...await getLibrary()} />
}
