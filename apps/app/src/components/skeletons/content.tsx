import { MoreHorizontal, Plus } from "lucide-react"
import { PageBody, PageHeader, TitleSkeleton } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { Avatar, Btn, Line, Loading, times, vary } from "./parts"

const TABS = ["All", "Guides", "Videos", "Documents", "Links", "Folders"]

export function ContentSkeleton() {
  return (
    <>
      <PageHeader title="Content" description="Videos, guides and links to share with clients." actions={
        <>
          <div className="hidden h-8 w-60 rounded-lg border border-input dark:bg-input/30 lg:block" />
          <Button size="icon-sm" variant="outline" disabled aria-label="Options"><MoreHorizontal /></Button>
          <Button size="sm" disabled><Plus /> Add content</Button>
        </>
      }>
        <div className="mx-4 mb-1 h-8 rounded-lg border border-input dark:bg-input/30 sm:mx-6 lg:hidden" />
        <div className="flex gap-5 overflow-hidden px-4 sm:px-6">
          {TABS.map((t, i) => <span key={t} className={cn("-mb-px shrink-0 border-b-2 py-2.5 text-sm font-medium", i ? "border-transparent text-muted-foreground" : "border-foreground")}>{t}</span>)}
        </div>
      </PageHeader>
      <div className="px-4 pt-5 pb-8 sm:px-6">
        <Loading />
        <div className="mb-2.5"><Line className="w-24" /></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {times(6, (i) => (
            <div key={i} className="overflow-hidden rounded-xl border border-hairline">
              <Skeleton className="aspect-video rounded-none" />
              <div className="p-3"><Line className={vary(i, "w-40", "w-48", "w-32")} /><Line size="xs" className="w-20" /><Btn className="mt-2 w-32" /></div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

/** Who has it already, and the folders it's in. */
const Share = ({ folders }: { folders: boolean }) => (
  <aside className="grid content-start gap-7">
    {(folders ? ["Shared with", "Folders"] : ["Shared with"]).map((t) => (
      <section key={t}>
        <div className="mb-2.5 flex h-7 items-center justify-between"><h2 className="text-sm font-semibold">{t}</h2><Btn className="w-20" /></div>
        <div className="divide-y divide-hairline rounded-xl border border-hairline">{times(2, (i) => <div key={i} className="flex items-center gap-2.5 px-3 py-2"><Avatar className="size-7" /><Line className={vary(i, "w-24", "w-20")} /></div>)}</div>
      </section>
    ))}
  </aside>
)

/** One piece of content, one of our guides, or a folder of them. */
export function ContentItemSkeleton({ kind = "item" }: { kind?: "item" | "guide" | "folder" }) {
  return (
    <>
      <PageHeader crumbs={[{ label: "Content", href: "/content" }]} title={<TitleSkeleton />} actions={<Btn className="w-28" />} />
      <PageBody>
        <Loading />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          {kind === "folder" ? (
            <div className="divide-y divide-hairline self-start rounded-xl border border-hairline">
              {times(4, (i) => <div key={i} className="flex items-center gap-3 p-3"><Skeleton className="aspect-video w-24 shrink-0 rounded-lg sm:w-32" /><div className="flex-1"><Line className={vary(i, "w-48", "w-36", "w-56")} /><div className="mt-1"><Line size="xs" className="w-28" /></div></div></div>)}
            </div>
          ) : (
            <div className={cn("min-w-0", kind === "guide" ? "max-w-2xl" : "max-w-3xl")}>
              <Skeleton className="aspect-video rounded-xl" />
              {kind === "guide" ? <><div className="mt-5"><Line className="w-52" /></div><div className="mt-2"><Line size="xl" className="w-72" /></div><div className="mt-1.5 mb-6"><Line className="w-full" /></div>{times(6, (i) => <Line key={i} size="base" className={vary(i, "w-full", "w-11/12", "w-full", "w-2/3")} />)}</>
                : <div className="mt-4"><Line size="lg" className="w-56" /><Line className="w-32" /></div>}
            </div>
          )}
          <Share folders={kind !== "folder"} />
        </div>
      </PageBody>
    </>
  )
}
