import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { createClient as createSupabase } from "@supabase/supabase-js"
import { WorkoutPlayer } from "@/components/training/workout-player"
import type { SavedDay } from "@/lib/exercises/convert"
import { toPlayerDays } from "@/lib/data/workouts"
import { env } from "@/lib/env"
import type { Database } from "@/lib/supabase/types"
import type { LogEntry } from "@/lib/workout-types"
import { logSharedWorkout } from "./actions"

type Shared = {
  client: string
  practice: { name: string; handle: string; logo_url: string | null; accent: string; apps?: string[] }
  program: { id: string; name: string; description: string | null; weeks: number | null }
  days: SavedDay[]
  last: Record<string, LogEntry[]>
}

export const metadata: Metadata = { title: "Your training", robots: { index: false, follow: false } }

/**
 * A client's plan link: their current program from their coach, to play in the gym on their phone (or to set
 * up in their own app). Whoever has the link can see and log against that one program; nothing else.
 */
export default function Page({ params }: PageProps<"/w/[token]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-sidebar" />}>
      <Plan params={params} />
    </Suspense>
  )
}

async function Plan({ params }: Pick<PageProps<"/w/[token]">, "params">) {
  const { token } = await params
  if (!/^[0-9a-f-]{36}$/.test(token)) notFound()
  const supabase = createSupabase<Database>(env.supabaseUrl, env.supabaseKey, { auth: { persistSession: false } })
  const { data } = await supabase.rpc("get_shared_program", { p_token: token })
  const p = data as Shared | null
  if (!p) notFound()
  const last = Object.fromEntries(Object.entries(p.last ?? {}).map(([k, v]) => [Number(k), v]))

  return (
    <WorkoutPlayer
      title={p.program.name}
      subtitle={`${p.client ? `${p.client}'s training` : "Your training"} · ${p.practice.name}`}
      days={toPlayerDays(p.days)}
      last={last}
      storageKey={`practice:workout:${token}`}
      onSave={async (log) => {
        "use server"
        return logSharedWorkout(token, log)
      }}
      accent={p.practice.accent}
      apps={p.practice.apps ?? []}
    />
  )
}
