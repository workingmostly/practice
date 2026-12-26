"use client"

import { Plus } from "lucide-react"
import { StatRow } from "@/components/billing/stat-tile"
import { PageBody, PageHeader } from "@/components/page-header"
import { PageTabs } from "@/components/page-tabs"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { APPS_TABS, BILLING_TABS, PROFILE_TABS, type PageTab } from "@/lib/page-tabs"
import { DOTTED_PAPER } from "@/lib/paper"
import { cn } from "@/lib/utils"
import { Avatar, Btn, Field, Line, Loading, times, vary } from "./parts"
import { WithTab } from "./with-tab"

function Tabbed({ title, description, tabs, of }: { title: string; description: string; tabs: PageTab[]; of: (tab: string) => React.ReactNode }) {
  return <WithTab options={Object.fromEntries(tabs.map((t) => [t.v, <div key={t.v}><PageHeader title={title} description={description}><PageTabs tabs={tabs} active={t.v} /></PageHeader><Loading />{of(t.v)}</div>]))} />
}

/** Something to change, with the client's view of it beside it. */
function WithPreview({ children, live, pay }: { children: React.ReactNode; /** With the switch that puts a profile live. */ live?: boolean; /** A payment page, not a profile. */ pay?: boolean }) {
  return (
    <PageBody>
      <div className="@container">
        <div className="mx-auto grid max-w-5xl grid-cols-1 items-start gap-8 @3xl:grid-cols-[minmax(0,1fr)_320px] @4xl:grid-cols-[minmax(0,1fr)_360px] @5xl:gap-14">
          <div className="mx-auto grid w-full max-w-xl min-w-0 content-start gap-4">{children}</div>
          <div className="hidden flex-col gap-3 @3xl:flex">
            {live ? <Skeleton className="h-[62px] rounded-xl" /> : null}
            <p className={cn("px-1 text-sm font-medium", live && "mt-2")}>Preview</p>
            <div className="-mt-1 overflow-hidden rounded-2xl border border-hairline bg-sidebar">
              <div className="flex h-9 items-center justify-center border-b border-hairline"><Skeleton className="h-3 w-40" /></div>
              {pay ? <PayPage /> : <ProfilePage />}
            </div>
          </div>
        </div>
      </div>
    </PageBody>
  )
}

function ProfilePage() {
  return (
    <div className="m-3 overflow-hidden rounded-2xl border border-hairline bg-background">
      <Skeleton className="h-20 rounded-none" />
      <div className="px-5 pb-6">
        <Skeleton className="-mt-8 size-16 rounded-full ring-4 ring-background" />
        <div className="mt-3"><Line size="lg" className="w-40" /><Line className="w-52" /></div>
        <div className="mt-4">{times(3, (i) => <Line key={i} className={vary(i, "w-full", "w-11/12", "w-1/2")} />)}</div>
        {times(2, (i) => <div key={i} className="mt-3 flex justify-between border-t border-hairline pt-3"><Line className="w-28" /><Line className="w-12" /></div>)}
        <Skeleton className="mt-6 h-10 rounded-lg" />
      </div>
    </div>
  )
}

function PayPage() {
  return (
    <div className="m-3 grid gap-4 rounded-2xl border border-hairline bg-background p-5">
      <div className="flex items-center gap-3"><Avatar className="size-11" /><div><Line className="w-10" /><Line className="w-40" /></div></div>
      <div><Line className="w-32" /><Line size="xl" className="mt-2 h-7 w-36" /></div>
      <Skeleton className="mt-2 h-11 rounded-lg" /><Skeleton className="h-11 rounded-lg" />
      <div className="mt-6 grid gap-1.5"><Line className="w-24" /><div className="h-11 rounded-lg border border-hairline" /></div>
      <div className="grid grid-cols-2 gap-3">{times(2, (i) => <div key={i} className="grid gap-1.5"><Line className="w-20" /><div className="h-11 rounded-lg border border-hairline" /></div>)}</div>
      <Skeleton className="h-11 rounded-lg" />
    </div>
  )
}

export const ProfileSkeleton = () => (
  <Tabbed title="Profile" description="Your public page and the enquiry form on it." tabs={PROFILE_TABS} of={(tab) => tab === "form" ? (
    <WithPreview>
      <div className="flex items-center gap-2"><Skeleton className="h-[18px] w-8 rounded-full" /><Line className="w-44" /></div>
      <Field label="Title" /><Field label="Introduction" className="h-16" />
      <div className="grid gap-2"><p className="flex h-7 items-center text-sm font-medium">Questions</p>{times(3, (i) => <div key={i} className="grid gap-2 rounded-xl border border-hairline p-3"><div className="flex gap-2"><div className="h-8 flex-1 rounded-lg border border-input dark:bg-input/30" /><div className="h-8 w-36 rounded-lg border border-input dark:bg-input/30" /></div><div className="flex h-8 items-center"><Line className="w-20" /></div></div>)}</div>
      <Field label="Thank-you message" />
    </WithPreview>
  ) : (
    <WithPreview live>
      <div className="flex rounded-lg bg-muted p-0.5 text-center text-sm font-medium"><span className="flex-1 rounded-md bg-background py-1.5 shadow-xs">Content</span><span className="flex-1 py-1.5 text-muted-foreground">Design</span></div>
      <div className="grid gap-3 rounded-xl border border-hairline p-4">
        <h2 className="-my-1 text-sm font-semibold">Profile</h2>
        <div className="flex items-center gap-3"><Skeleton className="size-16 rounded-full" /><div><Line className="w-24" /><Line size="xs" className="w-52" /></div></div>
        <Field label="Practice name" />
        <div className="grid grid-cols-2 gap-3"><Field label="Headline" /><Field label="Location" /></div>
        {times(2, (i) => <div key={i} className="flex h-[58px] items-center gap-3 rounded-lg border border-input px-3"><div className="flex-1"><Line className="w-24" /><Line size="xs" className="w-64" /></div><Skeleton className="h-[18px] w-8 rounded-full" /></div>)}
        <Field label="Bio" className="h-24" /><Field label="Tags" className="h-10" />
      </div>
      <div className="rounded-xl border border-hairline p-4"><h2 className="text-sm font-semibold">Services</h2><div className="mt-3 grid gap-2">{times(2, (i) => <Skeleton key={i} className="h-[58px] rounded-lg" />)}</div></div>
    </WithPreview>
  )} />
)

/** A list of payments, subscriptions or services, with the figures above it. */
function Money({ stats, chips, add, rows }: { stats: string[]; chips: string[]; add: string; rows: number }) {
  return (
    <>
      <StatRow>{stats.map((s, i) => <div key={s} className="min-w-0 rounded-xl border border-hairline px-4 py-3"><p className="truncate text-xs text-muted-foreground">{s}</p><div className="mt-1"><Line size="lg" className={vary(i, "w-16", "w-14", "w-6")} /></div></div>)}</StatRow>
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
        <div className="flex rounded-lg border border-hairline p-0.5">{chips.map((c, i) => <span key={c} className={cn("rounded-md px-2.5 py-1 text-sm", i ? "text-muted-foreground" : "bg-muted font-medium")}>{c}</span>)}</div>
        <Button size="sm" disabled className="ml-auto"><Plus /> {add}</Button>
      </div>
      <Rows n={rows} pill />
    </>
  )
}

const Rows = ({ n, pill }: { n: number; pill?: boolean }) => (
  <div className="divide-y divide-hairline border-t border-hairline">
    {times(n, (i) => (
      <div key={i} className="flex items-center gap-4 px-4 py-3 sm:px-6">
        <div className="min-w-0 flex-1"><Line size="base" className={vary(i, "w-32", "w-24", "w-36")} /><Line className={vary(i, "w-72", "w-64", "w-80")} /></div>
        <Line size="base" className="w-10" />{pill ? <Skeleton className="h-5 w-12 rounded-full" /> : null}<Skeleton className="size-7" />
      </div>
    ))}
  </div>
)

export const BillingSkeleton = () => (
  <Tabbed title="Billing" description="What you're paid, who's subscribed, what you sell and how clients pay you." tabs={BILLING_TABS} of={(tab) => tab === "methods" ? (
    <WithPreview pay>
      {["Card payments", "Bank transfers"].map((t) => (
        <section key={t} className="mb-2 grid gap-2.5"><div><h2 className="text-sm font-medium">{t}</h2><Line className="w-96" /></div><div className="flex h-[66px] items-center gap-3 rounded-xl border border-hairline px-4"><Skeleton className="size-8" /><div className="flex-1"><Line className="w-36" /><Line className="w-56" /></div><Btn /></div></section>
      ))}
      <section className="mb-2"><h2 className="text-sm font-medium">Other payments</h2><Line className="w-full" /></section>
      <Field label="Note to clients" className="h-16" />
    </WithPreview>
  ) : tab === "services" ? (
    <><div className="flex items-center gap-4 px-4 py-3 sm:px-6"><div className="flex-1"><Line className="w-full max-w-2xl" /></div><Button size="sm" disabled><Plus /> Add service</Button></div><Rows n={3} /></>
  ) : tab === "subscriptions" ? <Money stats={["Active subscriptions", "Coming in each month", "Payments failing"]} chips={["Current", "Cancelled"]} add="New subscription" rows={4} />
    : <Money stats={["Paid this month", "Outstanding", "Failed payments"]} chips={["All", "Unpaid", "Paid", "Void"]} add="Request payment" rows={6} />} />
)

export const AppsSkeleton = () => (
  <Tabbed title="Apps" description="The apps you and your clients train and log food in, and how Practice works with each." tabs={APPS_TABS} of={(tab) => (
    <PageBody className="grid max-w-5xl gap-10">
      <section>
        <div className="mb-4"><Line className="w-72" /></div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className={cn("flex h-[196px] justify-between overflow-hidden rounded-2xl border border-hairline p-5 sm:p-6 md:col-span-2", DOTTED_PAPER)}>
            <div className="flex-1"><div className="flex items-center gap-3"><Skeleton className="size-9 rounded-lg" /><div><Line size="base" className="w-40" /><Line size="xs" className="w-32" /></div></div><div className="mt-3"><Line className="w-96" /><Line className="w-80" /></div></div>
            <div className="mr-6 hidden gap-5 sm:flex"><Skeleton className="h-56 w-[122px] rounded-[23px]" /><Skeleton className="mt-6 h-56 w-[122px] rounded-[23px]" /></div>
          </div>
          {tab === "nutrition" ? times(4, (i) => <App key={i} />) : null}
        </div>
      </section>
      {tab === "nutrition" ? null : times(2, (s) => <section key={s}><div className="mb-0.5"><Line size="base" className="w-24" /></div><div className="mb-4"><Line className="w-80" /></div><div className="grid gap-3 md:grid-cols-2">{times(2 - s, (i) => <App key={i} tall={!s} />)}</div></section>)}
    </PageBody>
  )} />
)

const App = ({ tall }: { tall?: boolean }) => <div className={cn("rounded-xl border border-hairline p-4", tall && "min-h-[158px]")}><div className="flex items-center gap-3"><Skeleton className="size-9 rounded-lg" /><Line size="base" className="w-28" /></div><div className="mt-3"><Line className="w-full" /></div></div>

/** Practice's own admin area. */
export function AdminSkeleton() {
  return <><PageHeader title="Admin"><div className="flex gap-5 px-4 sm:px-6">{["w-16", "w-14", "w-10", "w-16"].map((w, i) => <div key={i} className="py-2.5"><Line className={w} /></div>)}</div></PageHeader><Loading /><div className="px-4 py-3 sm:px-6"><Skeleton className="h-9 w-72" /></div><div className="divide-y divide-hairline border-t border-hairline">{times(6, (i) => <div key={i} className="flex items-center gap-3 px-4 py-3 sm:px-6"><Avatar /><div className="flex-1"><Line className="w-36" /><Line size="xs" className="w-48" /></div><Btn /></div>)}</div></>
}
