import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { WorkoutPlayer } from "@/components/training/workout-player"
import { logWorkout } from "@/app/(app)/training/actions"
import { getProgram } from "@/lib/data/programs"
import { latestByDay, toPlayerDays } from "@/lib/data/workouts"
import { getScope } from "@/lib/dal"

export const metadata: Metadata = { title: "Play" }

/**
 * Playing a program in the gym, full screen and without the app around it. With ?client= it's that client's
 * session: last time's numbers show, and the finished workout saves to their record. ?day= starts a day straight away.
 */
export default function Page({ params, searchParams }: PageProps<"/training/[id]/play">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-sidebar" />}>
      <Play params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function Play({ params, searchParams }: Pick<PageProps<"/training/[id]/play">, "params" | "searchParams">) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const data = await getProgram(id)
  if (!data) notFound()

  const wanted = typeof sp.client === "string" ? sp.client : null
  const client = wanted ? data.clients.find((c) => c.id === wanted) ?? null : null
  const { supabase, workspace } = await getScope()
  const { data: logs } = client
    ? await supabase.from("workout_logs").select("day_position, entries")
        .eq("client_id", client.id).eq("program_id", id).order("finished_at", { ascending: false }).limit(60)
    : { data: [] }
  const day = typeof sp.day === "string" && /^\d+$/.test(sp.day) ? Number(sp.day) : null

  return (
    <WorkoutPlayer
      title={data.program.name}
      subtitle={client ? `With ${client.name}` : "Following along"}
      days={toPlayerDays(data.days)}
      last={latestByDay(logs ?? [])}
      initialDay={day}
      storageKey={`practice:workout:${id}:${client?.id ?? "coach"}`}
      exitHref={`/training/${id}`}
      onSave={logWorkout.bind(null, id)}
      clients={client ? [] : data.onProgram.map((c) => ({ id: c.id, name: c.name }))}
      clientId={client?.id ?? null}
      apps={workspace.apps ?? []}
    />
  )
}
