import { PageBody, PageHeader, TitleSkeleton } from "@/components/page-header"
import { PlanGrid, Templates, YourPlans } from "@/components/plans/plan-cards"
import { Skeleton } from "@/components/ui/skeleton"
import type { Area } from "@/lib/offers"
import { DOTTED_PAPER } from "@/lib/paper"
import { cn } from "@/lib/utils"
import { Avatar, Btn, Line, Loading, times, vary } from "./parts"

/** The banner at the top of Training and Nutrition, unless they've hidden it. */
export function CalloutSkeleton({ area }: { area: Area }) {
  return (
    <div className={cn("@container rounded-2xl border border-hairline", DOTTED_PAPER, area === "training" ? "[[data-hidden-callouts~=training]_&]:hidden" : "[[data-hidden-callouts~=nutrition]_&]:hidden")}>
      <div className="flex min-h-[231px] flex-col @min-[46rem]:flex-row @min-[46rem]:justify-between">
        <div className="flex-1 p-5 sm:p-6">
          <Line size="base" className="h-4 w-72" /><div className="mt-1.5"><Line className="w-96" /><Line className="w-64" /></div>
          <div className="mt-4 flex gap-6">{times(2, (i) => <div key={i}><Line size="xs" className="w-16" /><div className="mt-1.5 flex gap-1.5"><Skeleton className="size-7 rounded-[8px]" /><Skeleton className="size-7 rounded-[8px]" /></div></div>)}</div>
          <Btn className="mt-5 w-28" />
        </div>
        <div className="w-[122px] self-center @min-[46rem]:mr-10 @min-[46rem]:self-end rounded-t-[23px] border border-b-0 border-hairline bg-background p-[5px]"><Skeleton className="h-[175px] @min-[46rem]:h-[195px] rounded-t-[18px]" /></div>
      </div>
    </div>
  )
}

/** What's in a plan at a glance: a bar split into parts, then what they are. */
const Shares = ({ label = true }: { label?: boolean }) => <div className="grid gap-2"><div>{label ? <Line size="xs" className="w-12" /> : null}<Skeleton className="h-1.5 rounded-full" /></div><div className="flex gap-3">{["w-10", "w-8", "w-10"].map((w, i) => <Line key={i} size="xs" className={w} />)}</div></div>

export function PlansSkeleton() {
  return (
    <YourPlans>
      <Loading />
      <PlanGrid>
        {times(2, (i) => (
          <li key={i} className="rounded-xl border border-hairline p-4">
            <Line size="base" className={vary(i, "w-32", "w-40")} />
            <div className="mt-3"><Shares /></div>
            <div className="flex items-center gap-2 pt-4"><Avatar className="size-6" /><Line size="xs" className="w-14" /><Btn className="ml-auto w-16" /></div>
          </li>
        ))}
      </PlanGrid>
    </YourPlans>
  )
}

export function TemplatesSkeleton() {
  return (
    <Templates filter={["w-9", "w-16", "w-24"].map((w, i) => <Skeleton key={i} className={cn("h-7 rounded-full", w)} />)}>
      {times(6, (i) => (
        <li key={i} className="rounded-xl border border-hairline p-4">
          <Line size="base" className={vary(i, "w-32", "w-24", "w-40")} /><Line size="xs" className="w-20" />
          <div className="mt-2"><Line className="w-full" /><Line className={vary(i, "w-2/3", "w-1/2")} /></div>
          <div className="pt-4"><Shares label={false} /></div>
        </li>
      ))}
    </Templates>
  )
}

/** Down the side of a plan: who's on it, and the client's phone. */
function PlanAside({ clients = true, title }: { clients?: boolean; title: string }) {
  return (
    <aside className="grid gap-6 max-lg:hidden">
      {clients ? (
        <section>
          <div className="mb-2.5 flex h-7 items-center justify-between"><h2 className="text-sm font-semibold">{title}</h2><Btn className="w-20" /></div>
          <div className="divide-y divide-hairline rounded-xl border border-hairline">{times(2, (i) => <div key={i} className="flex items-center gap-2.5 px-3 py-2"><Avatar className="size-7" /><Line className={vary(i, "w-24", "w-20")} /></div>)}</div>
        </section>
      ) : null}
      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground">What your client sees</p>
        <div className="rounded-[2rem] border border-hairline bg-sidebar p-2">
          <div className="grid h-[450px] content-start gap-4 rounded-[1.5rem] bg-background px-4 pt-5">
            <div><Line size="xs" className="w-14" /><Line size="lg" className="w-28" /></div>
            <Skeleton className="h-9" />
            {times(3, (i) => <div key={i} className="flex gap-3"><Skeleton className="size-10 shrink-0" /><div className="flex-1"><Line className={vary(i, "w-32", "w-24", "w-36")} /><Line size="xs" className="w-20" /></div></div>)}
          </div>
        </div>
      </div>
    </aside>
  )
}

/** A plan's name and Save, which stay put at the top. */
const NameBar = ({ weeks }: { weeks?: boolean }) => (
  <div className="-mx-4 -mt-5 mb-6 border-b border-hairline px-4 py-3 sm:-mx-6 sm:-mt-6 sm:px-6">
    <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
      <div className="grid min-w-48 flex-1 gap-1"><p className="text-xs leading-4 font-medium text-muted-foreground">Name</p><div className="flex h-9 items-center rounded-lg border border-input px-2.5 dark:bg-input/30"><Line className="w-32" /></div></div>
      {weeks ? <div className="grid w-20 gap-1"><p className="text-xs leading-4 font-medium text-muted-foreground">Weeks</p><div className="h-9 rounded-lg border border-input dark:bg-input/30" /></div> : null}
      <div className="ml-auto flex items-center gap-2">{weeks ? <Btn className="h-8 w-[72px]" /> : null}<Btn className="h-8 w-14" /><Btn className="size-8" /></div>
    </div>
    {weeks ? <div className="mt-3"><Line className="w-56" /></div> : null}
  </div>
)
const COLUMNS = "grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]"

export function TrainingPlanSkeleton() {
  return (
    <>
      <PageHeader crumbs={[{ label: "Training", href: "/training" }]} title={<TitleSkeleton />} />
      <PageBody>
        <Loading />
        <NameBar weeks />
        <div className={COLUMNS}>
          <div className="min-w-0">
            <div className="flex gap-1.5"><Skeleton className="h-9 w-28 rounded-full" /><Skeleton className="h-9 w-28 rounded-full" /></div>
            <div className="mt-5"><Line size="lg" className="w-32" /><div className="mt-1"><Line className="w-60" /></div></div>
            <Skeleton className="mt-4 h-1.5 rounded-full" />
            <div className="mt-2 flex gap-1.5">{["w-14", "w-20", "w-14"].map((w, i) => <Skeleton key={i} className={cn("h-[19px]", w)} />)}</div>
            <div className="mt-6 grid gap-3">
              {times(3, (i) => (
                <div key={i} className="rounded-xl border border-hairline">
                  <div className="flex items-center gap-3 px-3 pt-3 pb-2"><Skeleton className="size-12 shrink-0 rounded-lg sm:ml-7" /><div className="flex-1"><Line className={vary(i, "w-40", "w-28", "w-36")} /><Line size="xs" className="w-32" /></div><Line size="xs" className="w-14" /></div>
                  <div className="grid gap-1 px-3 pt-5 pb-3">{times(3, (s) => <div key={s} className="flex h-8 items-center gap-1.5"><Skeleton className="mx-1 size-7" /><Skeleton className="h-8 w-28" /><Skeleton className="h-8 w-24" /><Skeleton className="h-8 w-16" /></div>)}</div>
                </div>
              ))}
            </div>
          </div>
          <PlanAside title="Clients on this training plan" />
        </div>
      </PageBody>
    </>
  )
}

/** The nutrition builder. A new plan has nobody on it yet. */
export function NutritionEditorSkeleton({ clients = false }: { clients?: boolean }) {
  return (
    <>
      <Loading />
      <NameBar />
      <div className={COLUMNS}>
        <div className="@container grid min-w-0 gap-3">
          <div className="rounded-xl border border-hairline">
            <div className="p-4 sm:p-5">
              <h2 className="text-sm font-semibold">Daily targets</h2>
              <div className="mt-4 grid grid-cols-2 gap-3 @xl:grid-cols-4">
                {["Calories", "Protein", "Carbs", "Fat"].map((l) => <div key={l} className="grid gap-1.5"><p className="text-sm leading-none font-medium">{l}</p><div className="flex h-11 items-center rounded-lg border border-input px-3 dark:bg-input/30"><Line size="base" className="w-10" /></div></div>)}
              </div>
              <Skeleton className="mt-4 h-2 rounded-full" />
              <div className="mt-2"><Line className="w-44" /></div>
              <div className="mt-3 flex flex-wrap gap-1.5">{["w-28", "w-20", "w-24", "w-20"].map((w, i) => <Skeleton key={i} className={cn("h-7 rounded-full", w)} />)}</div>
            </div>
            <div className="border-t border-hairline p-4 sm:p-5"><Line className="w-36" /><div className="mt-0.5"><Line className="w-64" /></div><div className="mt-3 flex flex-wrap gap-1.5">{["w-16", "w-14", "w-14", "w-20", "w-24"].map((w, i) => <Skeleton key={i} className={cn("h-7 rounded-full", w)} />)}</div></div>
          </div>
          <div className="rounded-xl border border-hairline p-4 sm:p-5">
            <h2 className="text-sm font-semibold">How they log food</h2>
            <div className="mt-3 grid gap-3 @md:grid-cols-2 @2xl:grid-cols-3">
              {times(3, (i) => <div key={i} className="overflow-hidden rounded-xl border border-hairline"><div className="h-20 border-b border-hairline bg-muted/40" /><div className="grid h-24 content-start p-3"><Line className="w-24" /><Line size="xs" className="w-full" /><Line size="xs" className="w-2/3" /></div></div>)}
            </div>
          </div>
          <div className="rounded-xl border border-hairline p-4 sm:p-5"><h2 className="text-sm font-semibold">Supplements</h2><div className="mt-0.5 mb-3"><Line className="w-80" /></div><Btn className="w-36" /></div>
        </div>
        <PlanAside clients={clients} title="Clients on this plan" />
      </div>
    </>
  )
}
