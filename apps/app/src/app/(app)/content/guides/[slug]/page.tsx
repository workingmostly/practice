import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ContentDetail } from "@/components/content/content-detail"
import { GuideArticle } from "@/components/content/guide-article"
import { getGuideItem } from "@/lib/data/content"
import { ContentItemSkeleton } from "@/components/skeletons/content"

export const metadata: Metadata = { title: "Practice guide" }

export default function Page({ params }: PageProps<"/content/guides/[slug]">) {
  return (
    <Suspense fallback={<ContentItemSkeleton kind="guide" />}>
      <Detail params={params} />
    </Suspense>
  )
}

async function Detail({ params }: Pick<PageProps<"/content/guides/[slug]">, "params">) {
  const { slug } = await params
  const data = await getGuideItem(slug)
  if (!data) notFound()
  return <ContentDetail {...data} article={<GuideArticle slug={slug} />} />
}
