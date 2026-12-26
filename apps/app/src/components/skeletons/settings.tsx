"use client"

import { PageBody, PageHeader } from "@/components/page-header"
import { PageTabs } from "@/components/page-tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { SETTINGS_TABS } from "@/lib/page-tabs"
import { Avatar, Btn, Field, Line, Loading, times, vary } from "./parts"
import { WithTab } from "./with-tab"

const Section = ({ title, about = true, children }: { title: string; about?: boolean; children: React.ReactNode }) => <section className="grid gap-4"><div><h2 className="font-semibold">{title}</h2>{about ? <div className="mt-0.5"><Line className="w-80" /></div> : null}</div>{children}</section>
const Box = ({ children }: { children: React.ReactNode }) => <div className="divide-y divide-hairline rounded-xl border border-hairline">{children}</div>

const TABS: Record<string, React.ReactNode> = {
  general: (
    <div className="grid gap-10">
      <Section title="Practice" about={false}>
        <div className="flex items-center gap-4"><Skeleton className="size-16 rounded-xl" /><div><p className="text-sm font-medium">Practice image</p><Line className="w-96" /><Line className="w-20" /><Btn className="mt-2 w-32" /></div></div>
        <div className="h-px bg-hairline" />
        <Field label="Practice name" /><Field label="Profile address" />
        <div className="mt-2"><p className="text-sm font-medium">What you coach</p><Line className="w-full" /><Line className="w-28" /></div>
        {([["Training", 2], ["Nutrition", 3]] as const).map(([l, n]) => <div key={l} className="grid gap-2"><p className="text-sm font-medium">{l}</p><Box>{times(n, (i) => <div key={i} className="flex gap-3 px-4 py-3"><Skeleton className="mt-0.5 size-4" /><div><Line className={vary(i, "w-20", "w-28", "w-32")} /><Line size="xs" className="w-48" /></div></div>)}</Box></div>)}
      </Section>
    </div>
  ),
  notifications: (
    <Section title="Notifications">
      <Box><div className="flex items-center gap-3 px-4 py-3"><Skeleton className="size-5" /><div className="flex-1"><Line className="w-52" /><Line className="w-40" /></div><Btn className="w-16" /></div></Box>
      <Box>
        <div className="flex justify-end gap-2 px-4 py-2.5 text-center text-xs font-medium text-muted-foreground"><span className="w-14">Email</span><span className="w-14">Device</span></div>
        {["New enquiries", "Payments", "Waivers", "Workouts", "Supplements"].map((l, i) => <div key={l} className="flex items-center gap-2 px-4 py-3"><div className="flex-1"><p className="text-sm font-medium">{l}</p><Line className={vary(i, "w-52", "w-72", "w-60")} /></div>{times(2, (c) => <span key={c} className="grid w-14 place-items-center"><Skeleton className="size-4" /></span>)}</div>)}
      </Box>
    </Section>
  ),
  waiver: (
    <Section title="Waiver">
      <div><p className="text-sm font-medium">Health questions</p><Line className="w-96" /></div>
      <div className="grid gap-2">{times(11, (i) => <div key={i} className="mr-9 flex h-8 items-center rounded-lg border border-input px-2.5 dark:bg-input/30"><Line className={vary(i, "w-96", "w-80", "w-88", "w-72")} /></div>)}</div>
      <Field label="Agreement" className="h-40" />
    </Section>
  ),
  subscription: (
    <div className="grid gap-8">
      <div className="grid gap-3 md:grid-cols-[1.5fr_1fr]">
        <div className="grid h-[337px] content-start gap-5 rounded-xl border border-hairline p-4 sm:p-5"><Skeleton className="h-6 w-14 rounded-full" /><div className="grid grid-cols-2 gap-4">{["Seats taken", "Total each month"].map((l) => <div key={l}><p className="text-sm text-muted-foreground">{l}</p><div className="mt-1"><Line size="xl" className="w-16" /></div></div>)}</div><Skeleton className="h-1.5 rounded-full" /><div><Line className="w-full" /><Line className="w-24" /></div><Btn className="w-20" /></div>
        <div className="grid h-[337px] content-start gap-4 rounded-xl border border-hairline p-4 sm:p-5"><h2 className="font-semibold">Payment method</h2><div className="flex gap-3"><Skeleton className="h-[60px] w-24" /><div><Line className="w-24" /><Line className="w-28" /></div></div><Btn /></div>
      </div>
      <div className="grid gap-4"><Line size="base" className="w-40" /><div className="grid gap-px overflow-hidden rounded-xl border border-hairline bg-hairline sm:grid-cols-2">{times(4, (i) => <div key={i} className="flex h-[102px] gap-3 bg-background p-4"><Skeleton className="size-4" /><div><Line className={vary(i, "w-36", "w-52", "w-40")} /><Line className="w-44" /></div></div>)}</div></div>
      <div className="grid gap-4"><h2 className="font-semibold">Invoices</h2><Box><div className="px-5 py-3"><Line className="w-28" /></div></Box></div>
    </div>
  ),
  referrals: (
    <Section title="Refer a coach">
      <Box>
        <div className="grid gap-2 p-4 sm:p-5"><p className="text-sm font-medium">Your link</p><div className="flex gap-2"><Skeleton className="h-9 flex-1" /><Skeleton className="h-9 w-24" /></div><Line className="w-72" /></div>
        <div className="grid gap-6 p-4 sm:p-5">
          <div className="grid gap-2.5"><Line className="w-52" /><div className="grid grid-cols-3 gap-1">{times(3, (i) => <Skeleton key={i} className="h-1.5 rounded-full" />)}</div><Line className="w-72" /></div>
          <div className="flex gap-10 sm:gap-14">{["Signed up", "Gone Pro", "Earned"].map((l) => <div key={l}><p className="text-sm text-muted-foreground">{l}</p><div className="mt-1"><Line size="xl" className="w-10" /></div></div>)}</div>
        </div>
      </Box>
    </Section>
  ),
  connections: (
    <div className="grid gap-10">
      <Section title="Business"><Box>{times(4, (i) => <div key={i} className="flex items-center gap-3 px-4 py-3"><Skeleton className="size-8" /><div className="flex-1"><Line size="base" className={vary(i, "w-44", "w-28", "w-36")} /><Line className="w-80" /></div><Btn /></div>)}</Box></Section>
      <Section title="Training and nutrition"><div className="flex items-center rounded-xl border border-hairline p-4"><div className="flex-1"><div className="flex gap-2">{times(7, (i) => <Skeleton key={i} className="size-8" />)}</div><div className="mt-3"><Line className="w-72" /></div></div><Btn className="w-32" /></div></Section>
    </div>
  ),
  ai: (
    <Section title="Connect to ChatGPT or Claude" about={false}>
      <Box>
        <div className="flex items-center gap-4 p-5"><Skeleton className="h-9 w-20 rounded-lg" /><div className="flex-1"><Line className="w-44" /><Line className="w-full" /><Line className="w-1/2" /></div></div>
        <div className="grid gap-6 p-5">{times(3, (i) => <div key={i} className="flex gap-3"><Avatar className="size-6" /><div className="flex-1"><Line size="base" className={vary(i, "w-48", "w-28", "w-36")} />{i === 2 ? <Line className="w-72" /> : <Skeleton className="mt-1.5 h-8" />}</div></div>)}</div>
        <div className="flex flex-wrap gap-2 p-5">{["w-44", "w-52", "w-56", "w-48"].map((w) => <Skeleton key={w} className={`h-7 rounded-full ${w}`} />)}</div>
      </Box>
    </Section>
  ),
  data: <div className="grid gap-10"><Section title="Your data"><Btn className="h-8 w-28" /></Section><Section title="Delete practice"><Btn className="h-8 w-32" /></Section></div>,
}

/** One tab, below the tabs themselves. */
export const SettingsTabSkeleton = ({ tab }: { tab: string }) => <><Loading />{TABS[tab]}</>

export const SettingsSkeleton = () => <WithTab options={Object.fromEntries(SETTINGS_TABS.map((t) => [t.v, <div key={t.v}><PageHeader title="Settings"><PageTabs tabs={SETTINGS_TABS} active={t.v} /></PageHeader><PageBody className="max-w-3xl"><SettingsTabSkeleton tab={t.v} /></PageBody></div>]))} />
