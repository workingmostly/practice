import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { ContentDetail } from "@/components/content/content-detail"
import { getContentItem } from "@/lib/data/content"
import { slugOfId } from "@/lib/guides"
import { ContentItemSkeleton } from "@/components/skeletons/content"

export const metadata: Metadata = { title: "Content" }

export default function Page({ params }: PageProps<"/content/[id]">) {
  return (
    <Suspense fallback={<ContentItemSkeleton />}>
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
