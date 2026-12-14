import { Suspense } from "react"
import type { Metadata } from "next"
import { ContentLibrary, type ContentItem } from "@/components/content/content-library"
import { PageHeader } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { getScope } from "@/lib/dal"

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
  const { supabase, wsId } = await getScope()
  const [{ data: items }, { data: clients }] = await Promise.all([
    supabase.from("content_items").select("id, url, title, description, thumbnail_url, provider, kind, tags, content_shares(clients(id, name))")
      .eq("workspace_id", wsId).order("created_at", { ascending: false }),
    supabase.from("clients").select("id, name").eq("workspace_id", wsId).in("status", ["active", "paused", "lead"]).order("name"),
  ])
  const list: ContentItem[] = (items ?? []).map((i) => ({
    id: i.id, url: i.url, title: i.title, description: i.description, thumbnail_url: i.thumbnail_url,
    provider: i.provider, kind: i.kind as ContentItem["kind"], tags: i.tags,
    sharedWith: i.content_shares.map((s) => s.clients).filter(Boolean) as { id: string; name: string }[],
  }))
  return <ContentLibrary items={list} clients={clients ?? []} />
}
