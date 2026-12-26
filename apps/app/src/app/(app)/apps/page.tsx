import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ChevronDown } from "lucide-react"
import { AppButton } from "@/components/apps/app-button"
import { PracticeCard } from "@/components/apps/practice-card"
import { AppIcon } from "@/components/clients/client-avatar"
import { PageBody, PageHeader } from "@/components/page-header"
import { StatusBadge } from "@/components/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { APP_GUIDES } from "@/lib/app-guides"
import { isSoon, nutritionAppsFor, trainingAppsFor } from "@/lib/clients"
import { getScope } from "@/lib/dal"
import { coachesNutrition, coachesTraining, toOffers } from "@/lib/offers"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Apps" }

/** What each app does with a plan, or will. */
const ABOUT: Record<string, string> = {
  strong: "Add a Strong link to each day of a plan, and clients add it to their app with one tap. Without one, they can copy the day in themselves.",
  hevy: "Send training plans to clients in Hevy.",
  garmin: "Send runs and rides to clients’ Garmin watches.",
  myfitnesspal: "Give clients their calorie and macro targets in MyFitnessPal.",
  macro: "Give clients their calorie and macro targets in MacroFactor.",
  usemacro: "Give clients their calorie and macro targets in Macro.",
  cronometer: "Give clients their calorie and macro targets in Cronometer.",
}

type Kind = "training" | "nutrition"

/**
 * Apps: the training and nutrition apps the coach and their clients use, a tab each. Add the ones the
 * practice works with; each says how programs get there and how to keep up with clients who log in it.
 */
export default function Page({ searchParams }: PageProps<"/apps">) {
  return (
    <Suspense fallback={<><PageHeader title="Apps" /><PageBody className="max-w-5xl"><CardsSkeleton /></PageBody></>}>
      <Apps searchParams={searchParams} />
    </Suspense>
  )
}

const CardsSkeleton = () => <div className="grid gap-4 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-40 rounded-xl" />)}</div>

type App = { value: string; label: string; icon: string | null; soon?: boolean; kind?: string }

async function Apps({ searchParams }: Pick<PageProps<"/apps">, "searchParams">) {
  const [{ supabase, wsId, workspace }, sp] = await Promise.all([getScope(), searchParams])
  const offers = toOffers(workspace.coaches)
  // Only the kinds of coaching the practice offers, training first.
  const tabs = ([
    { v: "training", l: "Training", show: coachesTraining(offers) },
    { v: "nutrition", l: "Nutrition", show: coachesNutrition(offers) },
  ] as const).filter((t) => t.show)
  const wanted = sp.tab === "nutrition" ? "nutrition" : sp.tab === "training" ? "training" : null
  const tab: Kind = tabs.find((t) => t.v === wanted)?.v ?? tabs[0]?.v ?? "training"

  const col = tab === "training" ? "training_app" : "nutrition_app"
  const { data } = await supabase.from("clients").select(`id, name, ${col}`).eq("workspace_id", wsId).neq("status", "archived")
  const clients = (data ?? []) as unknown as ({ id: string; name: string } & Record<string, string | null>)[]
  const used = new Set(workspace.apps ?? [])
  const owner = workspace.role === "owner"
  const list: App[] = (tab === "training" ? trainingAppsFor(offers) : nutritionAppsFor(offers)).filter((a) => a.value !== "other" && a.value !== "none")

  const both = offers.includes("strength") && offers.includes("conditioning")
  const card = (a: App) => <AppCard key={a.value} app={a} on={used.has(a.value)} owner={owner} clients={clients.filter((c) => c[col] === a.value)} />

  return (
    <>
      <PageHeader title="Apps" description="The apps you and your clients train and log food in, and how Practice works with each.">
        {tabs.length > 1 ? (
          <nav className="flex gap-5 overflow-x-auto px-4 sm:px-6">
            {tabs.map((t) => (
              <Link
                key={t.v}
                href={`/apps?tab=${t.v}`}
                aria-current={tab === t.v ? "page" : undefined}
                className={cn("-mb-px border-b-2 py-2.5 text-sm font-medium whitespace-nowrap", tab === t.v ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
              >
                {t.l}
              </Link>
            ))}
          </nav>
        ) : null}
      </PageHeader>
      <PageBody className="grid max-w-5xl gap-10">
        {tab === "training" ? (
          <>
            <Section description="Every client can follow their plan in Practice."><PracticeCard area="training" offers={offers} /></Section>
            {offers.includes("strength") ? <Section title={both ? "Strength" : "Other apps"} description="Clients can also follow workouts in Strong. Hevy is on the way.">{list.filter((a) => a.kind === "strength").map(card)}</Section> : null}
            {offers.includes("conditioning") ? <Section title={both ? "Conditioning" : "Other apps"} description="Clients can follow runs, rides and swims in Practice. Sending them to a watch is on the way.">{list.filter((a) => a.kind === "conditioning").map(card)}</Section> : null}
          </>
        ) : (
          <Section description={list.length ? "Every client can log their food in Practice. Other apps are on the way." : "Every client can see what to take in Practice."}><PracticeCard area="nutrition" offers={offers} />{list.map(card)}</Section>
        )}
        <p className="text-sm text-muted-foreground">
          Set each client&rsquo;s apps on their profile. Connecting accounts, like Google and Stripe, is in{" "}
          <Link href="/settings?tab=connections" className="underline underline-offset-2">Settings</Link>.
        </p>
      </PageBody>
    </>
  )
}

function Section({ title, description, children }: { title?: string; description: string; children: React.ReactNode }) {
  return (
    <section>
      {title ? <h2 className="mb-0.5 text-base font-semibold">{title}</h2> : null}
      <p className="mb-4 max-w-2xl text-sm text-muted-foreground">{description}</p>
      <ul className="grid gap-3 md:grid-cols-2">{children}</ul>
    </section>
  )
}

function AppCard({ app, on, owner, clients }: { app: App; on: boolean; owner: boolean; clients: { id: string; name: string }[] }) {
  const soon = isSoon(app)
  // Clients can always use Strong: there's nothing to add.
  const always = app.value === "strong"
  const g = soon ? null : APP_GUIDES[app.value]
  return (
    <li className={cn("flex flex-col rounded-xl border p-4 transition-colors", (on || always) && !soon ? "border-foreground/20 bg-background" : "border-hairline")}>
      <div className="flex items-center gap-3">
        <AppIcon src={app.icon} label={app.label} className="size-9 rounded-lg" />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-medium">
            {app.label}
            {soon ? <StatusBadge on={false}>Coming soon</StatusBadge> : <StatusBadge on={always || on}>{always ? "No setup needed" : on ? "Added" : "Not added"}</StatusBadge>}
          </p>
          {soon && !clients.length ? null : (
            <p className="text-xs text-muted-foreground">
              {clients.length === 1 ? "1 client uses it" : clients.length ? `${clients.length} clients use it` : "No clients use it yet"}
            </p>
          )}
        </div>
        {owner && !soon && !always ? <AppButton app={app.value} label={app.label} on={on} clients={clients.length} /> : null}
      </div>
      {ABOUT[app.value] ? <p className={cn("mt-3 text-sm", soon && "text-muted-foreground")}>{ABOUT[app.value]}</p> : null}
      {g ? (
        <details className="group mt-3">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            Keeping up with clients in {app.label}
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
          </summary>
          <p className="mt-2 text-sm">{g.how}</p>
          <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            {g.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
        </details>
      ) : null}
      {clients.length ? (
        <p className="mt-auto pt-3 text-xs text-muted-foreground">
          {clients.slice(0, 5).map((c, i) => (
            <span key={c.id}>{i ? ", " : ""}<Link href={`/clients?client=${c.id}`} className="underline-offset-2 hover:underline">{c.name}</Link></span>
          ))}
          {clients.length > 5 ? ` and ${clients.length - 5} more` : ""}
        </p>
      ) : null}
    </li>
  )
}
