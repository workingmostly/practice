import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ChevronDown } from "lucide-react"
import { AppButton } from "@/components/apps/app-button"
import { DiaryCard } from "@/components/apps/diary-card"
import { PlayerCard } from "@/components/apps/player-card"
import { AppIcon } from "@/components/clients/client-avatar"
import { PageBody, PageHeader } from "@/components/page-header"
import { StatusBadge } from "@/components/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { APP_GUIDES } from "@/lib/app-guides"
import { NUTRITION_APPS, TRAINING_APPS } from "@/lib/clients"
import { getScope } from "@/lib/dal"
import { coachesNutrition, coachesTraining, toOffers } from "@/lib/offers"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Apps" }

/**
 * How Practice supports each app. Hevy, Garmin and Macro can take plans directly once a client connects
 * (Hevy and Garmin through their APIs, Macro because it's ours). Strong, MyFitnessPal, Cronometer and
 * MacroFactor have no API open to us, so clients set them up from their plan with a guide.
 */
const SUPPORT: Record<string, { how: "sync" | "guided"; soon?: boolean; text: string }> = {
  hevy: { how: "sync", soon: true, text: "Programs go into clients' Hevy as routines once they connect their account. Until then, they copy them in from their plan link, under Hevy's exercise names." },
  strong: { how: "guided", text: "Add a Strong link to each day of a plan, and clients add it to their app with one tap. Without one, they can copy the day in themselves." },
  garmin: { how: "sync", soon: true, text: "Runs and rides go to clients' Garmin watches once they connect their account. Until then, they follow them from their plan link." },
  myfitnesspal: { how: "guided", text: "Clients set their calorie and macro goals in MyFitnessPal, step by step from their nutrition plan." },
  cronometer: { how: "guided", text: "Clients set their energy and macro targets in Cronometer, step by step from their nutrition plan." },
  macro: { how: "guided", text: "Clients switch MacroFactor to manual targets and enter yours, step by step from their nutrition plan." },
  usemacro: { how: "sync", soon: true, text: "Targets go straight into Macro from the client's nutrition plan." },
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

type App = { value: string; label: string; icon: string | null }

async function Apps({ searchParams }: Pick<PageProps<"/apps">, "searchParams">) {
  const [{ supabase, wsId, workspace }, sp] = await Promise.all([getScope(), searchParams])
  const offers = toOffers(workspace.offers)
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
  const list = (tab === "training" ? TRAINING_APPS : NUTRITION_APPS).filter((a) => a.value !== "other" && a.value !== "none")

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
        <Section
          description={tab === "training"
            ? "Every client can follow their program in Practice. Add the apps you'll also let clients use: their plan link then shows how to get their program into each one."
            : "Every client can log their food in Practice. Add the apps you'll also let clients use."}
        >
          {tab === "training" ? (
            <PlayerCard />
          ) : <DiaryCard />}
          {list.map((a) => (
            <AppCard key={a.value} app={a} on={used.has(a.value)} owner={owner} clients={clients.filter((c) => c[col] === a.value)} />
          ))}
        </Section>
        <p className="text-sm text-muted-foreground">
          Set each client&rsquo;s apps on their profile. Connecting accounts, like Google and Stripe, is in{" "}
          <Link href="/settings?tab=connections" className="underline underline-offset-2">Settings</Link>.
        </p>
      </PageBody>
    </>
  )
}

function Section({ description, children }: { description: string; children: React.ReactNode }) {
  return (
    <section>
      <p className="mb-4 max-w-2xl text-sm text-muted-foreground">{description}</p>
      <ul className="grid gap-3 md:grid-cols-2">{children}</ul>
    </section>
  )
}

function AppCard({ app, on, owner, clients }: { app: App; on: boolean; owner: boolean; clients: { id: string; name: string }[] }) {
  const g = APP_GUIDES[app.value]
  return (
    <li className={cn("flex flex-col rounded-xl border p-4 transition-colors", on ? "border-foreground/20 bg-background" : "border-hairline")}>
      <div className="flex items-center gap-3">
        <AppIcon src={app.icon} label={app.label} className="size-9 rounded-lg" />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-medium">
            {app.label}
            <StatusBadge on={on}>{on ? "Added" : "Not added"}</StatusBadge>
          </p>
          <p className="text-xs text-muted-foreground">
            {SUPPORT[app.value] ? `${supportLabel(SUPPORT[app.value])} · ` : ""}
            {clients.length === 1 ? "1 client uses it" : clients.length ? `${clients.length} clients use it` : "No clients use it yet"}
          </p>
        </div>
        {owner ? <AppButton app={app.value} label={app.label} on={on} clients={clients.length} /> : null}
      </div>
      {SUPPORT[app.value] ? <p className="mt-3 text-sm">{SUPPORT[app.value].text}</p> : null}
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

const supportLabel = ({ how, soon }: { how: "sync" | "guided"; soon?: boolean }) =>
  how === "guided" ? "Client copies it in" : soon ? "Automatic sync coming soon" : "Syncs automatically"
