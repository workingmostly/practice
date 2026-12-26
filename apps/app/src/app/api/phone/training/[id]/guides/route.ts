import { getProgram } from "@/lib/data/programs"
import { toPlayerDays } from "@/lib/data/workouts"
import { MUSCLES } from "@/lib/exercises/types"
import { forPhone, idOf, notFound } from "@/lib/phone"
import { phoneMotion } from "@/lib/phone-figure"

type Ctx = RouteContext<"/api/phone/training/[id]/guides">

/** How to do each of a plan's exercises, by name: the movement, the steps and the one thing to watch. All at once, for gyms with no signal. */
export const GET = forPhone<Ctx>(async (_, ctx) => {
  const data = await getProgram(await idOf(ctx, "plan"))
  if (!data) throw notFound("plan")
  return Object.fromEntries(toPlayerDays(data.days).flatMap((d) => d.exercises).map(({ exercise: ex, guide }) => {
    const also = ex.secondary.slice(0, 3).map((m) => MUSCLES[m].toLowerCase())
    return [ex.name, { muscles: ex.custom ? "" : [MUSCLES[ex.muscle], also.length ? `also ${also.join(", ")}` : null].filter(Boolean).join(" · "), steps: guide?.steps ?? [], tip: guide?.tip ?? null, ...phoneMotion(ex) }]
  }))
})
