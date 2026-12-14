import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { Settings2 } from "lucide-react"
import { InboxView } from "@/components/inbox/inbox-view"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getInbox, type InboxFilter } from "@/lib/data/inbox"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Inbox" }

const FILTERS: { value: InboxFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "enquiry", label: "Enquiries" },
  { value: "message", label: "Messages" },
  { value: "archived", label: "Archived" },
]

export default function Page({ searchParams }: PageProps<"/inbox">) {
  return (
    <Suspense fallback={<><PageHeader title="Inbox" /><div className="grid gap-2 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}</div></>}>
      <Inbox searchParams={searchParams} />
    </Suspense>
  )
}

async function Inbox({ searchParams }: { searchParams: PageProps<"/inbox">["searchParams"] }) {
  const sp = await searchParams
  const filter = FILTERS.some((f) => f.value === sp.filter) ? (sp.filter as InboxFilter) : "all"
  const item = typeof sp.item === "string" && /^[0-9a-f-]{36}$/.test(sp.item) ? sp.item : null
  const data = await getInbox(filter, item)
  return (
    <>
      <PageHeader
        title="Inbox"
        actions={
          <Button size="sm" variant="outline" asChild>
            <Link href="/inbox/sources"><Settings2 /> Sources</Link>
          </Button>
        }
      >
        <nav className="flex gap-5 overflow-x-auto px-4 sm:px-6">
          {FILTERS.map((f) => (
            <Link key={f.value} href={f.value === "all" ? "/inbox" : `/inbox?filter=${f.value}`} className={cn("-mb-px border-b-2 py-2.5 text-sm font-medium whitespace-nowrap", f.value === filter ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
              {f.label}
            </Link>
          ))}
        </nav>
      </PageHeader>
      <InboxView data={data} filter={filter} />
    </>
  )
}
