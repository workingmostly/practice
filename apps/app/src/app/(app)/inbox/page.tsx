import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { Settings2 } from "lucide-react"
import { InboxView } from "@/components/inbox/inbox-view"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { getInbox, type InboxFilter } from "@/lib/data/inbox"
import { InboxSkeleton } from "@/components/skeletons/inbox-calendar"
import { PageTabs } from "@/components/page-tabs"
import { INBOX_TABS } from "@/lib/page-tabs"

export const metadata: Metadata = { title: "Inbox" }

export default function Page({ searchParams }: PageProps<"/inbox">) {
  return (
    <Suspense fallback={<InboxSkeleton />}>
      <Inbox searchParams={searchParams} />
    </Suspense>
  )
}

async function Inbox({ searchParams }: { searchParams: PageProps<"/inbox">["searchParams"] }) {
  const sp = await searchParams
  const filter = INBOX_TABS.some((t) => t.v === sp.filter) ? (sp.filter as InboxFilter) : "all"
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
        <PageTabs tabs={INBOX_TABS} active={filter} />
      </PageHeader>
      <InboxView data={data} filter={filter} />
    </>
  )
}
