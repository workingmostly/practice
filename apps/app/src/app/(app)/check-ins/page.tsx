import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { CalendarPlus, ClipboardCheck, FileText, Video } from "lucide-react"
import { LogCheckIn } from "@/components/check-ins/log-check-in"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { listCheckIns } from "@/lib/data/check-ins"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Check-ins" }

const TABS = [
  { value: "to_review", label: "To review" },
  { value: "upcoming", label: "Upcoming" },
  { value: "done", label: "Done" },
  { value: "missed", label: "Missed" },
]

export default function Page({ searchParams }: PageProps<"/check-ins">) {
  return (
    <Suspense fallback={<><PageHeader title="Check-ins" /><div className="grid gap-2 p-6">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div></>}>
      <CheckIns searchParams={searchParams} />
    </Suspense>
  )
}

async function CheckIns({ searchParams }: { searchParams: PageProps<"/check-ins">["searchParams"] }) {
  const sp = await searchParams
  const status = TABS.some((t) => t.value === sp.status) ? String(sp.status) : "to_review"
  const { items, counts, clients } = await listCheckIns(status)

  return (
    <>
      <PageHeader
        title="Check-ins"
        actions={
          <>
            <Button size="sm" variant="outline" asChild><Link href="/calendar?new=1&kind=check_in"><CalendarPlus /> <span className="hidden sm:inline">Book</span></Link></Button>
            <LogCheckIn clients={clients} />
          </>
        }
      >
        <nav className="flex gap-5 overflow-x-auto px-4 sm:px-6">
          {TABS.map((t) => (
            <Link
              key={t.value}
              href={`/check-ins?status=${t.value}`}
              className={cn("-mb-px border-b-2 py-2.5 text-sm font-medium whitespace-nowrap", t.value === status ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
            >
              {t.label}{counts[t.value] ? <span className="ml-1.5 text-xs text-muted-foreground">{counts[t.value]}</span> : null}
            </Link>
          ))}
        </nav>
      </PageHeader>

      {items.length ? (
        <ul className="divide-y divide-hairline">
          {items.map((c) => (
            <li key={c.id}>
              <Link href={`/check-ins/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50 sm:px-6">
                {c.client ? <ClientAvatar name={c.client.name} src={c.client.avatar_url} /> : <span className="size-8 rounded-full bg-muted" />}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{c.client?.name ?? "Client removed"}</span>
                    {c.hasTranscript ? <FileText className="size-3.5 shrink-0 text-muted-foreground" aria-label="Has transcript" /> : null}
                  </div>
                  <div className="truncate text-sm text-muted-foreground">{c.when}{c.preview ? ` · ${c.preview}` : ""}</div>
                </div>
                {c.meetUrl && c.status === "upcoming" ? <Video className="size-4 shrink-0 text-muted-foreground" aria-label="Video call" /> : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={ClipboardCheck} title={status === "to_review" ? "Nothing to review" : "No check-ins here"}>
          {status === "to_review"
            ? "Check-ins land here once their time has passed, ready for notes. Book check-ins from the calendar or log one from a message."
            : "Book check-ins from the calendar, or log one you did by message."}
        </EmptyState>
      )}
    </>
  )
}
