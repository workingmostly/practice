import { getScope } from "@/lib/dal"
import { getProgram } from "@/lib/data/programs"
import { latestByDay, toPlayerDays } from "@/lib/data/workouts"
import { env } from "@/lib/env"
import { forPhone, idOf, notFound, sendPlan } from "@/lib/phone"
import { lastTime, toPhoneDay } from "@/lib/phone-plans"

type Ctx = RouteContext<"/api/phone/training/[id]">

/** A plan, with everything needed to play it with anyone on it: what they did last time, and the day that's next. */
export const GET = forPhone<Ctx>(async (_, ctx) => {
  const id = await idOf(ctx, "plan")
  const data = await getProgram(id)
  if (!data) throw notFound("plan")
  const days = toPlayerDays(data.days)
  const { supabase } = await getScope()
  const { data: logs } = data.onProgram.length
    ? await supabase.from("workout_logs").select("client_id, day_position, entries, finished_at").eq("program_id", id).in("client_id", data.onProgram.map((c) => c.id)).order("finished_at", { ascending: false }).limit(600)
    : { data: [] }
  return {
    id, name: data.program.name, detail: [`${days.length} day${days.length === 1 ? "" : "s"}`, data.program.weeks ? `${data.program.weeks} weeks` : null].filter(Boolean).join(" · "),
    description: data.program.description || null, webUrl: `${env.siteUrl}/training/${id}`,
    days: days.map(toPhoneDay),
    clients: data.onProgram.map((c) => {
      const theirs = (logs ?? []).filter((l) => l.client_id === c.id)
      return { id: c.id, name: c.name, avatarUrl: c.avatar_url, link: c.link, send: sendPlan(c, "training", c.link), ...lastTime(theirs, days, latestByDay(theirs)) }
    }),
    people: data.clients,
  }
})
