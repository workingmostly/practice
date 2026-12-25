import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { ContentDetail } from "@/components/content/content-detail"
import { PageBody, PageHeader, TitleSkeleton } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { getContentItem } from "@/lib/data/content"
import { slugOfId } from "@/lib/guides"

export const metadata: Metadata = { title: "Content" }

export default function Page({ params }: PageProps<"/content/[id]">) {
  return (
    <Suspense fallback={<><PageHeader crumbs={[{ label: "Content", href: "/content" }]} title={<TitleSkeleton />} /><PageBody><Skeleton className="h-96 rounded-xl" /></PageBody></>}>
      <Detail params={params} />
    </Suspense>
  )
}

async function Detail({ params }: Pick<PageProps<"/content/[id]">, "params">) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const data = await getContentItem(id)
  if (!data) notFound()
  const slug = slugOfId(data.item.id)
  if (slug) redirect(`/content/guides/${slug}`)
  return <ContentDetail {...data} />
}
