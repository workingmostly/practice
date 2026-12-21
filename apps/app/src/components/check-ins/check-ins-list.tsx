import Link from "next/link"
import { CalendarPlus, ClipboardCheck, FileText, Video } from "lucide-react"
import { LogCheckIn } from "@/components/check-ins/log-check-in"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { listCheckIns } from "@/lib/data/check-ins"
import { cn } from "@/lib/utils"

export const CHECK_IN_STATUSES = [
  { value: "to_review", label: "To review" },
  { value: "upcoming", label: "Upcoming" },
  { value: "done", label: "Done" },
  { value: "missed", label: "Missed" },
] as const

export const checkInsHref = (status = "to_review") =>
  status === "to_review" ? "/calendar?tab=check-ins" : `/calendar?tab=check-ins&status=${status}`

/** Calendar's Check-ins tab: check-ins by status, each opening its notes. */
export async function CheckInsList({ status: wanted }: { status?: string }) {
  const status = CHECK_IN_STATUSES.some((t) => t.value === wanted) ? wanted! : "to_review"
  const { items, counts, clients } = await listCheckIns(status)

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
        <div className="flex flex-1 flex-wrap gap-1.5">
          {CHECK_IN_STATUSES.map((t) => (
            <Link
              key={t.value}
              href={checkInsHref(t.value)}
              aria-current={t.value === status ? "page" : undefined}
              className={cn(
                "inline-flex h-8 items-center rounded-full px-3 text-sm font-medium transition-colors",
                t.value === status ? "bg-foreground text-background" : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {t.label}
              {counts[t.value] ? <span className={cn("ml-1.5 text-xs", t.value === status ? "text-background/70" : "text-muted-foreground")}>{counts[t.value]}</span> : null}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" asChild><Link href="/calendar?new=1&kind=check_in"><CalendarPlus /> <span className="hidden sm:inline">Book</span></Link></Button>
          <LogCheckIn clients={clients} />
        </div>
      </div>

      {items.length ? (
        <ul className="divide-y divide-hairline border-t border-hairline">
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
