import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ContentDetail } from "@/components/content/content-detail"
import { GuideArticle } from "@/components/content/guide-article"
import { PageBody, PageHeader, TitleSkeleton } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { getGuideItem } from "@/lib/data/content"

export const metadata: Metadata = { title: "Practice guide" }

export default function Page({ params }: PageProps<"/content/guides/[slug]">) {
  return (
    <Suspense fallback={<><PageHeader crumbs={[{ label: "Content", href: "/content" }]} title={<TitleSkeleton />} /><PageBody><Skeleton className="h-96 rounded-xl" /></PageBody></>}>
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
