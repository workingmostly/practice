import { Suspense } from "react"
import type { Metadata } from "next"
import { ContentLibrary } from "@/components/content/content-library"
import { getLibrary } from "@/lib/data/content"
import { ContentSkeleton } from "@/components/skeletons/content"

export const metadata: Metadata = { title: "Content" }

export default function Page() {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <Library />
    </Suspense>
  )
}

async function Library() {
  return <ContentLibrary {...await getLibrary()} />
}
