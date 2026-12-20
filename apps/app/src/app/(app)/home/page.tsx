import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, CalendarPlus, Check, Dumbbell, Globe, Plus, Salad, UserPlus, Users, Video, type LucideIcon } from "lucide-react"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { Sparkline } from "@/components/home/sparkline"
import { TaskList } from "@/components/home/task-list"
import { InstallNudge } from "@/components/install/install-guide"
import { PageBody, PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getHome, type HomeData } from "@/lib/data/home"
import { formatMoney } from "@/lib/format"
import type { Trend } from "@/lib/trends"
import { cn } from "@/lib/utils"
import { EmptyState } from "@/components/empty-state"

export const metadata: Metadata = { title: "Home" }

export default function Page() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Home />
    </Suspense>
  )
}

async function Home() {
  const data = await getHome()
  const s = data.stats
  const t = data.trends
  const setupLeft = data.setup.filter((x) => !x.done)

  return (
    <>
      <PageHeader
        title={data.greeting}
        actions={<Button size="sm" asChild><Link href="/clients?new=1"><Plus /> Add client</Link></Button>}
      />
      <PageBody className="grid gap-6">
        <InstallNudge />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Active clients" value={String(s.activeClients)} sub={s.activeClients ? "View all clients" : "None yet"} href="/clients"
            trend={t.activeClients} trendLabel="Active clients over the last 8 weeks" />
          <Stat label="Check-ins this week" value={String(s.checkInsThisWeek)} sub={s.checkInsThisWeek ? `${s.checkInsDone} done` : "None booked"} href="/check-ins"
            trend={t.checkIns} trendLabel="Check-ins per week over the last 8 weeks" />
          <Stat
            label="Paid this month"
            value={formatMoney(s.paidThisMonth, data.currency)}
            sub={s.outstanding ? `${formatMoney(s.outstanding, data.currency)} outstanding` : "Nothing outstanding"}
            href="/billing"
            trend={t.paid}
            trendLabel={`Paid per month over the last 6 months, ${t.paid.direction === "up" ? "ahead of" : t.paid.direction === "down" ? "behind" : "level with"} this point last month`}
            partial
          />
          <Stat label="New enquiries" value={String(s.newEnquiries)} sub={s.newEnquiries ? "Waiting in your inbox" : "All caught up"} href="/inbox" highlight={s.newEnquiries > 0}
            trend={t.enquiries} trendLabel="Enquiries per week over the last 8 weeks" />
        </div>

        {setupLeft.length ? <Setup items={data.setup} /> : null}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <Card title="Coming up" action={<Link href="/calendar" className="text-sm text-muted-foreground hover:text-foreground">Calendar</Link>}>
            {data.upcoming.length ? (
              <ul className="divide-y divide-hairline">
                {data.upcoming.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 py-2.5">
                    {e.client ? <ClientAvatar name={e.client.name} src={e.client.avatar_url} /> : <span className="size-8 shrink-0 rounded-full bg-muted" />}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{e.title}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {e.when}{e.kind === "check_in" ? " · Check-in" : e.kind === "session" ? " · Session" : ""}{e.location ? ` · ${e.location}` : ""}
                      </div>
                    </div>
                    {e.checkInId ? <Button size="sm" variant="ghost" asChild><Link href={`/check-ins/${e.checkInId}`}>Notes</Link></Button> : null}
                    {e.meetUrl ? <Button size="sm" variant="outline" asChild><a href={e.meetUrl} target="_blank" rel="noreferrer"><Video /> Join</a></Button> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                size="compact"
                className="flex-1 justify-center"
                icon={CalendarPlus}
                title="Nothing booked this week"
                actions={<Button size="sm" variant="outline" asChild><Link href="/calendar?new=1"><Plus /> Book a session</Link></Button>}
              >
                Sessions and check-ins for the next 7 days show up here, with Meet links to join.
              </EmptyState>
            )}
          </Card>

          <Card title="To do">
            <TaskList tasks={data.tasks} toReview={data.toReview} />
          </Card>
        </div>

        <Card
          title="Recent clients"
          action={<Link href="/clients" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">All clients <ArrowRight className="size-3.5" /></Link>}
        >
          {data.recent.length ? (
            <ul className="grid gap-x-8 sm:grid-cols-2 [&>li]:border-b [&>li]:border-hairline [&>li:last-child]:border-0 sm:[&>li:nth-last-child(2):nth-child(odd)]:border-0">
              {data.recent.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-2.5">
                  <ClientAvatar name={c.name} src={c.avatar_url} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{c.name}</div>
                    <div className="truncate text-xs text-muted-foreground">{c.goals.join(", ") || (c.status === "lead" ? "Lead" : "No goals yet")}</div>
                  </div>
                  <Button size="sm" variant="ghost" asChild><Link href={`/clients?client=${c.id}`}>View profile</Link></Button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
                size="compact"
                className="flex-1 justify-center"
              icon={Users}
              title="No clients yet"
              actions={<Button size="sm" asChild><Link href="/clients?new=1"><UserPlus /> Add your first client</Link></Button>}
            >
              Add clients one at a time, or import a CSV from your spreadsheet or old coaching app.
            </EmptyState>
          )}
        </Card>
      </PageBody>
    </>
  )
}

function Stat({ label, value, sub, href, highlight, trend, trendLabel, partial }: {
  label: string; value: string; sub: string; href: string; highlight?: boolean; trend?: Trend; trendLabel?: string; partial?: boolean
}) {
  return (
    <Link href={href} className="group flex h-full flex-col rounded-xl border border-hairline px-4 py-3.5 transition-shadow hover:shadow-card">
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <span className="truncate">{label}</span>
        <ArrowRight className="size-3 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden />
      </div>
      <div className="mt-1 flex items-end justify-between gap-3">
        <div className={cn("shrink-0 text-2xl font-semibold tracking-tight tabular-nums", highlight && "text-brand")}>{value}</div>
        {trend ? <Sparkline trend={trend} label={trendLabel ?? label} partial={partial} className="mb-1" /> : null}
      </div>
      <div className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</div>
    </Link>
  )
}

function Card({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex h-full min-h-72 flex-col rounded-xl border border-hairline px-4 py-3.5">
      <div className="mb-1 flex h-7 items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        {action}
      </div>
      <div className="flex flex-1 flex-col">{children}</div>
    </section>
  )
}

/** The empty state inside a Home card: centred in whatever space the card has. */
const SETUP_ICONS: Record<string, LucideIcon> = { client: UserPlus, program: Dumbbell, nutrition: Salad, profile: Globe }

function Setup({ items }: { items: HomeData["setup"] }) {
  const done = items.filter((i) => i.done).length
  const pct = Math.round((done / items.length) * 100)
  return (
    <section className="rounded-xl border border-hairline bg-muted/40 p-4">
      <div className="flex items-center gap-4">
        <ProgressRing value={pct} />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">Set up your practice</h2>
          <p className="text-sm text-muted-foreground">{done} of {items.length} done. Each step takes a couple of minutes.</p>
        </div>
      </div>
      <ul className="mt-4 grid auto-rows-fr gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((i) => {
          const Icon = SETUP_ICONS[i.key]
          return (
            <li key={i.key}>
              <Link
                href={i.href}
                className={cn(
                  "group flex h-full flex-col rounded-xl border border-hairline bg-background p-3.5 transition-shadow",
                  i.done ? "opacity-70" : "hover:shadow-card",
                )}
              >
                <div className="flex items-start justify-between">
                  {i.logos.length ? (
                    <div className="flex gap-1.5">
                      {/* Each logo as an app icon: one tile shape and one fine edge, so white logos don't melt into
                          the card. The icons bring a faint edge of their own; it's trimmed off so there's only ours. */}
                      {i.logos.map((src) => (
                        <span key={src} className="relative size-9 shrink-0 overflow-hidden rounded-[10px] bg-white after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:ring-1 after:ring-black/10 after:ring-inset">
                          <img src={src} alt="" className="size-full scale-[1.03] object-cover" />
                        </span>
                      ))}
                    </div>
                  ) : Icon ? (
                    <div className="grid size-9 place-items-center rounded-[10px] bg-foreground text-background">
                      <Icon className="size-[18px]" />
                    </div>
                  ) : null}
                  <span
                    className={cn(
                      "grid size-5 place-items-center rounded-full border",
                      i.done ? "border-emerald-600 bg-emerald-600 text-white" : "border-input",
                    )}
                    aria-label={i.done ? "Done" : "Not done"}
                  >
                    {i.done ? <Check className="size-3" strokeWidth={3} /> : null}
                  </span>
                </div>
                <div className="mt-3 text-sm font-medium">{i.label}</div>
                <p className="mt-0.5 line-clamp-2 flex-1 text-xs text-muted-foreground">{i.description}</p>
                <div className={cn("mt-3 inline-flex items-center gap-1 text-xs font-medium", i.done ? "text-emerald-700" : "text-foreground")}>
                  {i.done ? "Done" : <>{i.cta} <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" /></>}
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function ProgressRing({ value }: { value: number }) {
  const r = 18
  const c = 2 * Math.PI * r
  return (
    <div className="relative grid size-12 shrink-0 place-items-center">
      <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="22" cy="22" r={r} fill="none" strokeWidth="4" className="stroke-muted" />
        <circle cx="22" cy="22" r={r} fill="none" strokeWidth="4" strokeLinecap="round" className="stroke-foreground transition-[stroke-dashoffset]" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} />
      </svg>
      <span className="text-[11px] font-semibold tabular-nums">{value}%</span>
    </div>
  )
}

function HomeSkeleton() {
  return (
    <>
      <PageHeader title="Home" />
      <PageBody className="grid gap-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
        <Skeleton className="h-64 rounded-xl" />
      </PageBody>
    </>
  )
}
