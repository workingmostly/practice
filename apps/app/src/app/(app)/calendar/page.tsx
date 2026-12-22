import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { CalendarView } from "@/components/calendar/calendar-view"
import { CheckInsList } from "@/components/check-ins/check-ins-list"
import { PageHeader } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { getCalendar, type CalView } from "@/lib/data/calendar"
import { getWorkspace } from "@/lib/dal"
import { googleConfigured } from "@/lib/google"
import { zonedParts } from "@/lib/format"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Calendar" }

/**
 * Two tabs: the schedule, and check-ins (the notes side of the sessions on it). Consults will sit on the
 * schedule too, so sessions of every kind live here rather than in pages of their own.
 */
export default function Page({ searchParams }: PageProps<"/calendar">) {
  return (
    <Suspense fallback={<><PageHeader title="Calendar" /><div className="p-6"><Skeleton className="h-[560px] rounded-xl" /></div></>}>
      <CalendarTabs searchParams={searchParams} />
    </Suspense>
  )
}

async function CalendarTabs({ searchParams }: { searchParams: PageProps<"/calendar">["searchParams"] }) {
  const sp = await searchParams
  const tab = sp.tab === "check-ins" ? "check-ins" : "schedule"
  return (
    // The schedule fills the pane on bigger screens, so its times scroll and everything above them stays.
    <div className={cn(tab === "schedule" && "md:flex md:h-full md:flex-col")}>
      <PageHeader title="Calendar" className="shrink-0">
        <nav className="flex gap-5 overflow-x-auto px-4 sm:px-6">
          {[{ v: "schedule", l: "Schedule", href: "/calendar" }, { v: "check-ins", l: "Check-ins", href: "/calendar?tab=check-ins" }].map((t) => (
            <Link
              key={t.v}
              href={t.href}
              aria-current={tab === t.v ? "page" : undefined}
              className={cn("-mb-px border-b-2 py-2.5 text-sm font-medium whitespace-nowrap", tab === t.v ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
            >
              {t.l}
            </Link>
          ))}
        </nav>
      </PageHeader>
      <Suspense key={tab} fallback={<div className="p-6"><Skeleton className="h-[560px] rounded-xl" /></div>}>
        {tab === "check-ins" ? <CheckInsList status={typeof sp.status === "string" ? sp.status : undefined} /> : <Calendar searchParams={searchParams} />}
      </Suspense>
    </div>
  )
}

async function Calendar({ searchParams }: { searchParams: PageProps<"/calendar">["searchParams"] }) {
  const sp = await searchParams
  const view: CalView = sp.view === "month" || sp.view === "day" ? sp.view : "week"
  let date = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : null
  if (!date) {
    const ws = await getWorkspace()
    const t = zonedParts(new Date(), ws.timezone)
    date = `${t.year}-${String(t.month).padStart(2, "0")}-${String(t.day).padStart(2, "0")}`
  }
  const [data, ws] = await Promise.all([getCalendar(view, date), getWorkspace()])
  const canConnect = !googleConfigured() ? "unavailable" : ws.role === "owner" ? "ready" : "owner"
  return <CalendarView key={`${view}-${date}`} view={view} date={date} googleConnect={canConnect} {...data} />
}
