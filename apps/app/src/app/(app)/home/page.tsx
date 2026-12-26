import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, CalendarPlus, Check, Globe, Inbox, Landmark, Plus, Salad, Signature, UserPlus, Users, Video, Activity, type LucideIcon } from "lucide-react"
import { EventIcon } from "@/components/calendar/event-icon"
import { eventLook } from "@/components/calendar/event-kinds"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { Sparkline } from "@/components/home/sparkline"
import { ClientsTable } from "@/components/clients/clients-table"
import { OptionalSetup } from "@/components/home/optional-setup"
import { DOTTED_PAPER } from "@/lib/paper"
import { CopyProfileLink } from "@/components/home/copy-profile-link"
import { InstallNudge } from "@/components/install/install-guide"
import { PageBody, PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { listClients } from "@/lib/data/clients"
import { getHome, type HomeData } from "@/lib/data/home"
import { getPlan } from "@/lib/data/plan"
import { FounderThanks } from "@/components/plan/founder-badge"
import { PlanAlert } from "@/components/plan/plan-strip"
import { getWorkspace } from "@/lib/dal"
import { toOffers } from "@/lib/offers"
import { PROFILE_HOST } from "@/lib/profile"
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
  const [data, clients, workspace, plan] = await Promise.all([getHome(), listClients(), getWorkspace(), getPlan()])
  const s = data.stats
  const t = data.trends
  const setupLeft = data.setup.filter((x) => !x.done)
  const extrasDone = data.extras.filter((x) => x.done).length

  return (
    <>
      <PageHeader
        title={data.greeting}
        actions={<Button size="sm" asChild><Link href="/clients?new=1"><Plus /> Add client</Link></Button>}
      />
      <PageBody className="grid gap-6">
        <PlanAlert plan={plan} />
        {workspace.founder ? <FounderThanks practice={workspace.id}><InstallNudge /></FounderThanks> : <InstallNudge />}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Active clients" value={String(s.activeClients)} sub={s.activeClients ? "View all clients" : "None yet"} href="/clients"
            trend={t.activeClients} trendLabel="Active clients over the last 8 weeks" />
          <Stat label="Sessions this week" value={String(s.sessionsThisWeek)} sub={s.sessionsThisWeek ? `${s.sessionsDone} done` : "None booked"} href="/calendar" />
          <Stat
            label="Paid this month"
            value={formatMoney(s.paidThisMonth, data.currency)}
            sub={s.outstanding ? `${formatMoney(s.outstanding, data.currency)} outstanding` : "Nothing outstanding"}
            href="/billing"
            trend={t.paid}
            trendLabel={`Paid per month over the last 6 months, ${t.paid.direction === "up" ? "ahead of" : t.paid.direction === "down" ? "behind" : "level with"} this point last month`}
            partial
          />
          <Stat label="New enquiries" value={String(s.newEnquiries)} sub={s.newEnquiries ? "Waiting in your inbox" : "All caught up"} href="/inbox"
            trend={t.enquiries} trendLabel="Enquiries per week over the last 8 weeks" />
        </div>

        {setupLeft.length ? <Setup items={data.setup} /> : extrasDone < data.extras.length ? (
          <OptionalSetup practice={workspace.id} done={extrasDone} total={data.extras.length} meter={<ProgressRing value={Math.round((extrasDone / data.extras.length) * 100)} />}><SetupCards items={data.extras} className="sm:grid-cols-3" /></OptionalSetup>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <Card title="Coming up" action={<Link href="/calendar" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">Calendar <ArrowRight className="size-3.5" /></Link>}>
            {data.upcoming.length ? (
              <ul className="divide-y divide-hairline">
                {data.upcoming.map((e) => {
                  const look = eventLook(e)
                  return (
                  <li key={e.id} className="flex items-center gap-3 py-2.5">
                    {/* Who it’s with. Without a client, the kind of event takes their place. */}
                    {e.client ? <ClientAvatar name={e.client.name} src={e.client.avatar_url} className="size-9" /> : <EventIcon look={look} />}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{e.title}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className={cn("flex shrink-0 items-center gap-1 rounded px-1.5 py-px font-medium", look.tone)}>{e.client ? <look.icon aria-hidden className="size-3" /> : null}{look.label}</span>
                        <span className="truncate">{e.when}{e.location ? ` · ${e.location}` : ""}</span>
                      </div>
                    </div>
                    {e.checkInId ? <Button size="sm" variant="ghost" asChild><Link href={`/check-ins/${e.checkInId}`}>Notes</Link></Button> : null}
                    {e.meetUrl ? <Button size="sm" variant="outline" asChild><a href={e.meetUrl} target="_blank" rel="noreferrer"><Video /> Join</a></Button> : null}
                  </li>
                  )
                })}
              </ul>
            ) : data.requests.length ? (
              <EmptyRow icon={CalendarPlus} title="Nothing booked this week">
                <Button size="sm" variant="outline" asChild><Link href="/calendar?new=1"><Plus /> Book a session</Link></Button>
              </EmptyRow>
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

          <Card title="Enquiries" action={<Link href="/inbox" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">Inbox <ArrowRight className="size-3.5" /></Link>}>
            <Requests list={data.requests} slim={data.upcoming.length > 0} profile={{ url: `${PROFILE_HOST}/${workspace.handle}`, published: workspace.profile_published }} />
          </Card>
        </div>

        <Card
          title="Recent clients"
          table={Boolean(clients?.length)}
          action={<Link href="/clients" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">All clients <ArrowRight className="size-3.5" /></Link>}
        >
          {!clients ? <p className="py-8 text-center text-sm text-muted-foreground">Your clients didn’t load. They’re safe. Refresh the page to try again.</p> : clients.length ? (
            // The clients table in small: the newest few, each row full width, no toolbar.
            <ClientsTable rows={clients} offers={toOffers(workspace.coaches)} mini={{ limit: 5 }} />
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

function Stat({ label, value, sub, href, trend, trendLabel, partial }: {
  label: string; value: string; sub: string; href: string; trend?: Trend; trendLabel?: string; partial?: boolean
}) {
  return (
    <Link href={href} className="group flex h-full flex-col rounded-xl border border-hairline px-4 py-3.5 transition-shadow hover:shadow-card">
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <span className="truncate">{label}</span>
        <ArrowRight className="size-3 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden />
      </div>
      <div className="mt-1 flex items-end justify-between gap-3">
        <div className="shrink-0 text-2xl font-semibold tracking-tight tabular-nums">{value}</div>
        {trend ? <Sparkline trend={trend} label={trendLabel ?? label} partial={partial} className="mb-1" /> : null}
      </div>
      <div className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</div>
    </Link>
  )
}

/** Enquiries from the profile's form, newest first; each opens in the Inbox. Unread ones are marked. */
function Requests({ list, slim, profile }: { list: HomeData["requests"]; /** Beside a card with things in it. */ slim: boolean; profile: { url: string; published: boolean } }) {
  if (!list.length && slim) return <EmptyRow icon={Inbox} title="No enquiries yet"><CopyProfileLink {...profile} /></EmptyRow>
  if (!list.length) {
    return (
      <EmptyState
        size="compact"
        className="flex-1 justify-center"
        icon={Inbox}
        title="No enquiries yet"
        actions={<CopyProfileLink {...profile} />}
      >
        Share your profile, and when someone fills in its enquiry form, it shows up here.
      </EmptyState>
    )
  }
  return (
    <ul className="divide-y divide-hairline">
      {list.map((r) => (
        <li key={r.id}>
          <Link href={`/inbox?item=${r.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/50">
            <ClientAvatar name={r.name} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className={cn("truncate text-sm", r.unread ? "font-semibold" : "font-medium")}>{r.name}</span>
                {r.unread ? <span className="size-1.5 shrink-0 rounded-full bg-brand" aria-label="New" /> : null}
              </div>
              {r.preview ? <div className="truncate text-xs text-muted-foreground">{r.preview}</div> : null}
            </div>
            <span className="shrink-0 text-xs text-muted-foreground">{r.when}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** An empty card next to one that isn't: a single row, so it doesn't make them both tall. */
function EmptyRow({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 py-2.5">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg border border-hairline bg-muted"><Icon className="size-4 text-muted-foreground" /></span>
      <p className="flex-1 text-sm whitespace-nowrap text-muted-foreground">{title}</p>
      {children}
    </div>
  )
}

/** As tall as what’s in it, so a short list leaves room for what’s below. Side by side, a pair matches the taller. */
function Card({ title, action, table = false, children }: { title: string; action?: React.ReactNode; /** Holds a table, whose rows run edge to edge and bring their own spacing. */ table?: boolean; children: React.ReactNode }) {
  return (
    <section className={cn("flex h-full flex-col rounded-xl border border-hairline px-4 pt-3.5", table ? "overflow-hidden pb-3.5 md:pb-0" : "pb-1")}>
      {/* The space under the title matches the space above it: a list's rows add the rest of theirs. */}
      <div className={cn("flex h-7 items-center justify-between", table ? "mb-3.5" : "mb-1")}>
        <h2 className="text-sm font-semibold">{title}</h2>
        {action}
      </div>
      <div className="flex flex-1 flex-col">{children}</div>
    </section>
  )
}

// Our own icons sit with the logos beside them: a light tile in light mode (the bank icon's colours), a raised dark one in dark.
const OWN_TILE = "bg-[#f1efea] text-[#57534d] ring-1 ring-black/10 ring-inset dark:bg-accent dark:text-foreground dark:ring-white/10"
// Logos that come on white have one without it for dark mode, where they sit on the same raised tile as our own icons.
const DARK_LOGOS = new Set(["/icons/googlecalendar.png", "/icons/googlemeet.png", "/icons/googledocs.svg", "/icons/notion.png", "/icons/youtube.svg"])
const SETUP_ICONS: Record<string, LucideIcon> = { client: UserPlus, program: Activity, nutrition: Salad, profile: Globe, waiver: Signature }

function Setup({ items }: { items: HomeData["setup"] }) {
  const done = items.filter((i) => i.done).length
  const pct = Math.round((done / items.length) * 100)
  return (
    <section className={cn("rounded-xl border border-hairline p-4", DOTTED_PAPER)}>
      <div className="flex items-center gap-4">
        <ProgressRing value={pct} />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">Set up your practice</h2>
          <p className="text-sm text-muted-foreground">{done} of {items.length} done. The rest can wait until you need it.</p>
        </div>
      </div>
      <SetupCards items={items} className="sm:grid-cols-2 xl:grid-cols-4" />
    </section>
  )
}

function SetupCards({ items, className }: { items: HomeData["setup"]; className: string }) {
  return (
    <ul className={cn("mt-4 grid auto-rows-fr gap-3", className)}>
      {items.map((i) => {
        const Icon = SETUP_ICONS[i.key]
        return (
          <li key={i.key} className="min-w-0">
            <Link
              href={i.href}
              className={cn(
                "group flex h-full flex-col rounded-xl border border-hairline bg-background p-3.5 transition-shadow",
                i.done ? "*:opacity-70" : "hover:shadow-card",
              )}
            >
              <div className="flex items-start justify-between">
                {i.logos.length ? (
                  <div className="flex -space-x-0.5">
                    {/* Each logo as an app icon: one tile shape and one fine edge, so white logos don't melt into
                        the card. The icons bring a faint edge of their own; it's trimmed off so there's only ours.
                        Overlapping, each is ringed in the card's colour so the one behind reads as tucked under. */}
                    {i.logos.map((src) => (
                      <span key={src} className="relative size-9 shrink-0 overflow-hidden rounded-[10px] bg-white shadow-[0_0_0_2px_var(--background)] dark:bg-accent after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:ring-1 after:ring-black/10 after:ring-inset dark:after:ring-white/10">
                        <img src={src} alt="" className={cn("size-full scale-[1.03] object-cover", DARK_LOGOS.has(src) && "dark:hidden")} />
                        {DARK_LOGOS.has(src) ? <img src={src.replace("/icons/", "/icons/dark/")} alt="" className="hidden size-full scale-[1.03] object-cover dark:block" /> : null}
                        {/* The bank is our icon, not a brand's, so in dark mode it matches our others. */}
                        {src === "/icons/bank.svg" ? <span className={cn("absolute inset-0 hidden place-items-center rounded-[inherit] dark:grid", OWN_TILE)}><Landmark className="size-[18px]" /></span> : null}
                      </span>
                    ))}
                  </div>
                ) : Icon ? (
                  <div className={cn("grid size-9 place-items-center rounded-[10px]", OWN_TILE)}>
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
              <div className={cn("mt-3 inline-flex items-center gap-1 text-xs font-medium", i.done ? "text-emerald-700 dark:text-emerald-400" : "text-foreground")}>
                {i.done ? "Done" : <>{i.cta} <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" /></>}
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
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
