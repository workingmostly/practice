import { Suspense } from "react"
import type { Metadata } from "next"
import { ContentLibrary } from "@/components/content/content-library"
import { Plus } from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getLibrary } from "@/lib/data/content"

export const metadata: Metadata = { title: "Content" }

export default function Page() {
  return (
    <Suspense fallback={
      <>
        <PageHeader title="Content" description="Videos, guides and links to share with clients." actions={<Button size="sm" disabled><Plus /> Add content</Button>} />
        <div className="grid gap-4 p-6 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="aspect-video rounded-xl" />)}</div>
      </>
    }>
      <Library />
    </Suspense>
  )
}

async function Library() {
  return <ContentLibrary {...await getLibrary()} />
}
