import { ArrowUpDown } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { PageHeader, TitleSkeleton } from "@/components/page-header"
import { Avatar, Btn, Line, Loading, times, vary } from "./parts"

/** The search box and the filters beside it, as in FilterBar. */
export function FilterRow({ filters = 1, sort = false }: { filters?: number; sort?: boolean }) {
  return (
    <div className="@container px-4 py-3 sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="h-9 w-full rounded-lg border border-input dark:bg-input/30 @min-[46rem]:max-w-xs @min-[46rem]:flex-1" />
        <div className="flex w-full items-center gap-2 *:h-9 *:flex-1 *:rounded-lg *:border *:border-input @min-[46rem]:w-auto @min-[46rem]:grow @min-[46rem]:*:flex-none">
          {times(filters, (i) => <div key={i} className="@min-[46rem]:w-36" />)}
          {sort ? <div className="ml-auto @min-[46rem]:w-44" /> : null}
        </div>
      </div>
    </div>
  )
}

/** The clients table, or on a phone, its cards. `mini` is Home's. */
export function TableRows({ n, mini = false }: { n: number; mini?: boolean }) {
  const first = mini ? "pl-4!" : "pl-6!", last = mini ? "pr-4!" : "pr-6!"
  return (
    <>
      <div className={cn("hidden overflow-hidden md:block", mini && "-mx-4")}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-hairline text-left text-xs text-muted-foreground *:px-3 *:py-2 *:font-medium">
              <th className={first}><span className="inline-flex items-center gap-1">Client <ArrowUpDown className="size-3" /></span></th>
              <th><span className="inline-flex items-center gap-1">Next session <ArrowUpDown className="size-3" /></span></th>
              <th>Training</th><th>Apps</th><th>Goal</th><th>Nutrition</th><th className={cn(last, "text-right")}>Contact</th>
            </tr>
          </thead>
          <tbody>
            {times(n, (i) => (
              <tr key={i} className={cn("border-b border-hairline *:px-3", mini && "last:border-b-0")}>
                <td className={cn("py-2.5", first)}><div className="flex items-center gap-2.5"><Avatar /><Line className={vary(i, "w-20", "w-24", "w-16", "w-24")} /></div></td>
                <td><Line className={vary(i, "w-24", "w-20", "w-24")} /></td>
                <td><Line className={vary(i, "w-28", "w-24", "w-20")} /></td>
                <td><Skeleton className="size-5" /></td>
                <td><Line className={vary(i, "w-32", "w-40", "w-24")} /></td>
                <td><Line className="w-24" /></td>
                <td className={last}><Btn className="ml-auto w-[86px]" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={cn("grid gap-2 md:hidden", !mini && "px-4 pb-4")}>
        {times(n, (i) => (
          <div key={i} className="flex items-start gap-3 rounded-xl border border-hairline p-3">
            <Avatar className="size-10" />
            <div className="flex-1"><Line size="base" className={vary(i, "w-28", "w-24")} /><Line className="w-40" /><div className="mt-1"><Line size="xs" className="w-32" /></div></div>
          </div>
        ))}
      </div>
    </>
  )
}

export const ClientsSkeleton = () => <><Loading /><FilterRow sort /><TableRows n={8} /></>

/** Below a client's name and photo: their plans and next session, then what's happened lately. */
export function OverviewSkeleton() {
  return (
    <>
      <div className="mb-7 grid gap-3 sm:grid-cols-3">
        {["Training", "Nutrition", "Next session"].map((l, i) => (
          <div key={l} className="rounded-xl border border-hairline px-3.5 py-3">
            <p className="text-xs text-muted-foreground">{l}</p>
            <div className="mt-0.5"><Line className={vary(i, "w-24", "w-16", "w-28")} /></div>
            <Line size="xs" className={vary(i, "w-20", "w-24", "w-24")} />
          </div>
        ))}
      </div>
      <div className="mb-7">
        <div className="mb-2.5 flex h-7 items-center"><Line className="w-28" /></div>
        <div className="divide-y divide-hairline rounded-xl border border-hairline">
          {times(3, (i) => <div key={i} className="flex items-center gap-3 px-3.5 py-2.5"><div className="flex-1"><Line className={vary(i, "w-20", "w-24")} /><Line size="xs" className="w-28" /></div><Line className="w-32" /></div>)}
        </div>
      </div>
      <h3 className="mb-2.5 flex h-7 items-center text-sm font-semibold">Details</h3>
      <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {["Email", "Phone number", "Preferred contact method", "Started"].map((l, i) => <div key={l}><p className="text-xs text-muted-foreground">{l}</p><div className="mt-0.5"><Line className={vary(i, "w-36", "w-24", "w-20")} /></div></div>)}
      </div>
    </>
  )
}

export function ClientSkeleton() {
  return (
    <>
      <PageHeader crumbs={[{ label: "Clients", href: "/clients" }]} title={<TitleSkeleton />} />
      <Loading />
      <div className="border-b border-hairline px-4 pt-5 pb-4 sm:px-6">
        <div className="flex items-start gap-3"><Avatar className="size-12" /><div><Line size="lg" className="w-28" /><Line className="w-40" /></div></div>
        <div className="mt-3 flex flex-wrap gap-2"><Btn className="w-44" /><Btn className="w-28" /><Btn className="w-32" /></div>
      </div>
      <div className="flex h-[33px] items-center gap-4 overflow-hidden border-b border-hairline px-4 sm:px-6">
        {["w-16", "w-14", "w-16", "w-16", "w-12", "w-10"].map((w, i) => <Line key={i} className={w} />)}
      </div>
      <div className="max-w-4xl px-4 py-5 sm:px-6"><OverviewSkeleton /></div>
    </>
  )
}

/** Choosing what one client takes. */
export function ClientSupplementsSkeleton() {
  return (
    <div className="grid max-w-2xl gap-5">
      <Loading />
      <Line className="w-72" />
      <div className="divide-y divide-hairline rounded-xl border border-hairline">
        {times(3, (i) => <div key={i} className="flex items-center gap-3 p-3"><Skeleton className="size-9" /><div className="grid flex-1 gap-2"><Line className={vary(i, "w-24", "w-32")} /><div className="flex gap-2"><Skeleton className="h-8 w-28" /><Skeleton className="h-8 w-28" /></div></div></div>)}
      </div>
      <Btn className="w-40" />
    </div>
  )
}
