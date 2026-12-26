import { ArrowRight, Plus } from "lucide-react"
import { PageBody, PageHeader, TitleSkeleton } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { DOTTED_PAPER } from "@/lib/paper"
import { cn } from "@/lib/utils"
import { TableRows } from "./clients"
import { Avatar, Line, Loading, times, vary } from "./parts"

export function HomeSkeleton() {
  return (
    <>
      <PageHeader title={<TitleSkeleton />} actions={<Button size="sm" disabled><Plus /> Add client</Button>} />
      <PageBody className="grid grid-cols-1 gap-6">
        <Loading />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {["Active clients", "Sessions this week", "Paid this month", "New enquiries"].map((label, i) => (
            <div key={label} className="rounded-xl border border-hairline px-4 py-3.5">
              <p className="flex items-center gap-1 text-xs text-muted-foreground"><span className="truncate">{label}</span><ArrowRight className="size-3 shrink-0" /></p>
              <div className="mt-1"><Line size="xl" className={vary(i, "w-8", "w-8", "w-16", "w-8")} /></div>
              <div className="mt-0.5"><Line size="xs" className={vary(i, "w-20", "w-12", "w-24", "w-24")} /></div>
            </div>
          ))}
        </div>
        {/* Whichever they had last time (lib/layout-hints.ts), if either. */}
        <Setup title="Set up your practice" n={4} className="hidden [[data-home-setup=setup]_&]:block" grid="sm:grid-cols-2 xl:grid-cols-4" />
        <Setup title="Optional extras" n={3} className="hidden [[data-home-setup=extras]_&]:block" grid="sm:grid-cols-3" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <Card title="Coming up" more="Calendar">
            {times(4, (i) => (
              <div key={i} className="flex items-center gap-3 py-2.5">
                <Avatar className="size-9" />
                <div className="flex-1"><Line className={vary(i, "w-32", "w-36", "w-28", "w-40")} /><div className="mt-0.5"><Line size="xs" className={vary(i, "w-44", "w-36", "w-48", "w-40")} /></div></div>
              </div>
            ))}
          </Card>
          <Card title="Enquiries" more="Inbox">
            {times(2, (i) => (
              <div key={i} className="flex items-center gap-3 py-2.5">
                <Avatar />
                <div className="flex-1"><Line className={vary(i, "w-24", "w-28")} /><Line size="xs" className={vary(i, "w-40", "w-32")} /></div>
                <Line size="xs" className="w-16" />
              </div>
            ))}
          </Card>
        </div>
        <Card title="Recent clients" more="All clients" table><TableRows n={5} mini /></Card>
      </PageBody>
    </>
  )
}

function Card({ title, more, table, children }: { title: string; more: string; table?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("rounded-xl border border-hairline px-4 pt-3.5", table ? "overflow-hidden pb-3.5 md:pb-0" : "pb-1")}>
      <div className={cn("flex h-7 items-center justify-between", table ? "mb-3.5" : "mb-1")}>
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">{more} <ArrowRight className="size-3.5" /></span>
      </div>
      <div className={table ? undefined : "divide-y divide-hairline"}>{children}</div>
    </div>
  )
}

function Setup({ title, n, className, grid }: { title: string; n: number; className: string; grid: string }) {
  return (
    <div className={cn("rounded-xl border border-hairline p-4", DOTTED_PAPER, className)}>
      <div className="flex items-center gap-4">
        <Skeleton className="size-12 rounded-full" />
        <div><p className="text-sm font-semibold">{title}</p><Line className="w-56" /></div>
      </div>
      <div className={cn("mt-4 grid gap-3", grid)}>
        {times(n, (i) => (
          <div key={i} className="rounded-xl border border-hairline bg-background p-3.5">
            <Skeleton className="size-9 rounded-[10px]" />
            <div className="mt-3"><Line className="w-28" /></div>
            <div className="mt-0.5"><Line size="xs" className="w-full" /><Line size="xs" className="w-2/3" /></div>
            <div className="mt-3"><Line size="xs" className="w-14" /></div>
          </div>
        ))}
      </div>
    </div>
  )
}
