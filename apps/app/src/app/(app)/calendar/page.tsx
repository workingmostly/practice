import { Suspense } from "react"
import type { Metadata } from "next"
import { Plus } from "lucide-react"
import { CalendarView } from "@/components/calendar/calendar-view"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getCalendar, type CalView } from "@/lib/data/calendar"
import { getWorkspace } from "@/lib/dal"
import { googleConfigured } from "@/lib/google"
import { zonedParts } from "@/lib/format"

export const metadata: Metadata = { title: "Calendar" }

/** Everything booked, of every kind. Check-in notes open from their event, or from the client. */
export default function Page({ searchParams }: PageProps<"/calendar">) {
  return (
    <Suspense fallback={<><PageHeader title="Calendar" actions={<Button size="sm" disabled><Plus /> New event</Button>} /><div className="p-6"><Skeleton className="h-[560px] rounded-xl" /></div></>}>
      <Calendar searchParams={searchParams} />
    </Suspense>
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
