"use client"

import { ChevronLeft, ChevronRight, Plus, Settings2 } from "lucide-react"
import { PageBody, PageHeader, TitleSkeleton } from "@/components/page-header"
import { PageTabs } from "@/components/page-tabs"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { INBOX_TABS } from "@/lib/page-tabs"
import { Avatar, Btn, Line, Loading, times, vary } from "./parts"
import { WithTab } from "./with-tab"

export const InboxSkeleton = () => <WithTab param="filter" options={Object.fromEntries(INBOX_TABS.map((t) => [t.v, <Inbox key={t.v} active={t.v} />]))} />

function Inbox({ active }: { active: string }) {
  return (
    <>
      <PageHeader title="Inbox" actions={<Button size="sm" variant="outline" disabled><Settings2 /> Sources</Button>}><PageTabs tabs={INBOX_TABS} active={active} /></PageHeader>
      <Loading />
      <div className="grid min-h-[calc(100dvh-8rem)] md:grid-cols-[minmax(280px,380px)_minmax(0,1fr)]">
        <div className="border-r border-hairline">
          {times(6, (i) => (
            <div key={i} className="flex gap-3 border-b border-hairline px-4 py-3">
              <Avatar />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-3"><Line className={vary(i, "w-24", "w-28", "w-20")} /><Line size="xs" className="w-16" /></div>
                <Line className={vary(i, "w-28", "w-36")} /><Line size="xs" className={vary(i, "w-full", "w-4/5", "w-11/12")} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

export function SourcesSkeleton() {
  return (
    <div className="mt-6 divide-y divide-hairline rounded-xl border border-hairline">
      <Loading />
      {times(4, (i) => <div key={i} className="flex items-center gap-4 px-4 py-3"><div className="flex-1"><Line size="base" className={vary(i, "w-40", "w-24", "w-32")} /><Line className={vary(i, "w-64", "w-56", "w-60")} /></div>{i ? null : <Btn className="w-20" />}</div>)}
    </div>
  )
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
// Where a few sessions might be: the day, and how far down the hours.
const BOOKED = [[0, 3], [1, 5], [2, 2], [3, 4], [4, 3], [4, 7]] as const

export const CalendarSkeleton = () => <WithTab param="view" options={{ week: <Calendar view="Week" />, day: <Calendar view="Day" />, month: <Calendar view="Month" /> }} />

function Calendar({ view }: { view: "Day" | "Week" | "Month" }) {
  const cols = view === "Day" ? 1 : 7
  const grid = { gridTemplateColumns: `${view === "Month" ? "" : "56px "}repeat(${cols}, minmax(0, 1fr))` }
  return (
    <div className="flex min-h-0 flex-col md:h-full">
      <PageHeader className="shrink-0" title="Calendar" actions={<Button size="sm" disabled><Plus /> New event</Button>} />
      <Loading />
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-1">
          <Button size="icon-sm" variant="outline" disabled aria-label="Back"><ChevronLeft /></Button><Button size="icon-sm" variant="outline" disabled aria-label="Forward"><ChevronRight /></Button><Button size="sm" variant="outline" disabled>Today</Button>
        </div>
        <div className="min-w-0 flex-1"><Line size="base" className="w-40" /></div>
        <div className="hidden rounded-lg border border-hairline p-0.5 md:flex">
          {["Day", "Week", "Month"].map((v) => <span key={v} className={v === view ? "rounded-md bg-muted px-2.5 py-1 text-sm font-medium" : "rounded-md px-2.5 py-1 text-sm text-muted-foreground"}>{v}</span>)}
        </div>
      </div>
      <div className="hidden min-h-80 flex-1 flex-col overflow-hidden border-t border-hairline md:flex">
        <div className="grid shrink-0 border-b border-hairline" style={grid}>
          {view === "Month" ? null : <div />}
          {view === "Day" ? <div className="h-7 border-l border-hairline" /> : DAYS.map((d) => <div key={d} className="border-l border-hairline px-2 py-1.5 text-xs text-muted-foreground first:border-l-0">{d}</div>)}
        </div>
        {view === "Month" ? (
          <div className="grid flex-1 auto-rows-fr" style={grid}>
            {times(35, (i) => <div key={i} className="grid content-start gap-1 border-b border-l border-hairline p-2 [&:nth-child(7n+1)]:border-l-0"><Line size="xs" className="w-4" />{i % 4 === 1 ? <Skeleton className="h-5" /> : null}</div>)}
          </div>
        ) : (
          <div className="relative grid flex-1" style={grid}>
            <div>{times(16, (i) => <div key={i} className="flex h-12 justify-end pr-2"><Line size="xs" className="w-7" /></div>)}</div>
            {times(cols, (d) => (
              <div key={d} className="relative border-l border-hairline">
                {times(16, (h) => <div key={h} className="h-12 border-b border-hairline/60" />)}
                {BOOKED.filter(([day]) => day === d).map(([, h]) => <Skeleton key={h} className="absolute right-1 left-1 h-11" style={{ top: h * 48 }} />)}
              </div>
            ))}
          </div>
        )}
      </div>
      {/* On a phone it's a list of days. */}
      <div className="grid gap-5 px-4 pb-4 md:hidden">
        {times(4, (i) => <div key={i} className="grid gap-2"><Line className="w-28" /><Skeleton className="h-14 rounded-lg" /></div>)}
      </div>
    </div>
  )
}

export function CheckInSkeleton() {
  return (
    <>
      <PageHeader crumbs={[{ label: "Calendar", href: "/calendar" }]} title={<TitleSkeleton />} />
      <PageBody>
        <Loading />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="min-w-0">
            <div className="mb-6 flex items-center gap-3"><Avatar className="size-11" /><div><Line size="lg" className="w-28" /><Line className="w-56" /></div></div>
            <div className="grid gap-6">
              <div className="flex items-center gap-2"><div className="h-9 w-40 rounded-lg border border-input" /><Btn /></div>
              <section><h2 className="mb-2 text-sm font-semibold">Notes</h2><div className="h-72 rounded-lg border border-input dark:bg-input/30" /></section>
              <section><h2 className="mb-2 text-sm font-semibold">Transcript</h2><div className="h-[62px] rounded-xl border border-dashed border-hairline" /></section>
            </div>
          </div>
          <aside>
            <h2 className="mb-2 text-sm font-semibold">Previous check-ins</h2>
            <div className="grid gap-2">{times(2, (i) => <div key={i} className="rounded-lg border border-hairline px-3 py-2"><Line className="w-28" /><Line size="xs" className="w-full" /><Line size="xs" className="w-11/12" /><Line size="xs" className="w-1/2" /></div>)}</div>
          </aside>
        </div>
      </PageBody>
    </>
  )
}
