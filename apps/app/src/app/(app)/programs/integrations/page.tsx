import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { AppIcon } from "@/components/clients/client-avatar"
import { PageHeader } from "@/components/page-header"
import { ProgramsTabs } from "@/components/programs/programs-tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { NUTRITION_APPS, TRAINING_APPS } from "@/lib/clients"
import { getScope } from "@/lib/dal"

export const metadata: Metadata = { title: "Integrations" }

/** How a coach follows a client's training or food logging in each app. None of these offer an open API. */
const GUIDES: Record<string, { how: string; steps: string[] }> = {
  hevy: {
    how: "Follow the client in Hevy to see every logged workout.",
    steps: ["Ask the client to make their Hevy profile visible to followers.", "Search for their username in Hevy and follow them.", "Their workouts appear in your Hevy feed after each session."],
  },
  strong: {
    how: "Strong has no sharing feed, so clients export or screenshot workouts.",
    steps: ["Ask the client to share a workout from Strong's history (Share > Image or Text).", "Or export everything from Settings > Export data as a CSV and send it before check-ins."],
  },
  runna: {
    how: "Runna syncs runs to Strava and Garmin, so follow the client there.",
    steps: ["Ask the client to connect Runna to Strava in Runna's settings.", "Follow them on Strava to see each run with pace and heart rate."],
  },
  garmin: {
    how: "Connect with the client in Garmin Connect.",
    steps: ["Send a connection request to the client in Garmin Connect.", "Ask them to share activities with connections in their privacy settings."],
  },
  strava: {
    how: "Follow the client on Strava.",
    steps: ["Follow the client on Strava and ask them to approve you if their profile is private.", "Check their activities before each check-in."],
  },
  trainingpeaks: {
    how: "Coach the client inside TrainingPeaks.",
    steps: ["Invite the client to your TrainingPeaks coach account.", "Their completed workouts and metrics show in your calendar there."],
  },
  myfitnesspal: {
    how: "Become friends with the client and they can share their diary.",
    steps: ["Ask the client to set their diary sharing to Friends in MyFitnessPal's privacy settings.", "Add them as a friend to see daily calories and macros."],
  },
  macro: {
    how: "MacroFactor has no sharing, so ask for screenshots or exports.",
    steps: ["Ask the client to screenshot their weekly nutrition summary before check-ins.", "Or export data from Settings > Data management and send the file."],
  },
  usemacro: {
    how: "A direct connection to Macro is coming soon. Until then, ask for a quick summary.",
    steps: ["Ask the client to screenshot their daily totals in Macro before check-ins."],
  },
  cronometer: {
    how: "Use Cronometer's professional sharing.",
    steps: ["Ask the client to add you under Settings > Profile > Professional (it needs your Cronometer email).", "Their diary and nutrient summaries appear in your account."],
  },
}

export default function Page() {
  return (
    <>
      <PageHeader title="Programs"><ProgramsTabs /></PageHeader>
      <div className="px-4 py-5 sm:px-6">
        <p className="mb-5 max-w-2xl text-sm text-muted-foreground">
          These apps don&apos;t let other software read clients&apos; data, so Practice records which app each client uses and gives you the quickest way to follow along.
          Set a client&apos;s apps on their profile.
        </p>
        <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
          <Apps />
        </Suspense>
      </div>
    </>
  )
}

async function Apps() {
  const { supabase, wsId } = await getScope()
  const { data } = await supabase.from("clients").select("id, name, training_app, nutrition_app").eq("workspace_id", wsId).neq("status", "archived")
  const clients = data ?? []
  const apps = [...TRAINING_APPS, ...NUTRITION_APPS].filter((a) => GUIDES[a.value])
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {apps.map((a) => {
        const using = clients.filter((c) => c.training_app === a.value || c.nutrition_app === a.value)
        const g = GUIDES[a.value]
        return (
          <li key={a.value} className="rounded-xl border border-hairline p-4">
            <div className="flex items-center gap-2.5">
              <AppIcon src={a.icon} label={a.label} className="size-7 rounded-md" />
              <div className="flex-1 font-medium">{a.label}</div>
              <span className="text-xs text-muted-foreground">{using.length ? `${using.length} client${using.length === 1 ? "" : "s"}` : "No clients"}</span>
            </div>
            <p className="mt-2.5 text-sm">{g.how}</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              {g.steps.map((s) => <li key={s}>{s}</li>)}
            </ol>
            {using.length ? (
              <p className="mt-3 text-xs text-muted-foreground">
                {using.slice(0, 6).map((c, i) => (
                  <span key={c.id}>{i ? ", " : ""}<Link href={`/clients?client=${c.id}`} className="underline-offset-2 hover:underline">{c.name}</Link></span>
                ))}
                {using.length > 6 ? ` and ${using.length - 6} more` : ""}
              </p>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
