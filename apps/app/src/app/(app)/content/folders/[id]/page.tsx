import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { FolderDetail } from "@/components/content/folder-detail"
import { PageBody, PageHeader, TitleSkeleton } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { getFolder } from "@/lib/data/content"

export const metadata: Metadata = { title: "Folder" }

export default function Page({ params }: PageProps<"/content/folders/[id]">) {
  return (
    <Suspense fallback={<><PageHeader crumbs={[{ label: "Content", href: "/content" }]} title={<TitleSkeleton />} /><PageBody><Skeleton className="h-96 rounded-xl" /></PageBody></>}>
      <Detail params={params} />
    </Suspense>
  )
}

async function Detail({ params }: Pick<PageProps<"/content/folders/[id]">, "params">) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const data = await getFolder(id)
  if (!data) notFound()
  return <FolderDetail {...data} />
}
