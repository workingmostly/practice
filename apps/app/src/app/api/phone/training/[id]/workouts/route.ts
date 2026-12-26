import { logWorkout, type LogInput } from "@/app/(app)/training/actions"
import { bodyOf, check, forPhone, idOf, mustExist } from "@/lib/phone"
import { planExists } from "@/lib/phone-plans"

type Ctx = RouteContext<"/api/phone/training/[id]/workouts">

/** A workout the coach took a client through, saved to that client's record. */
export const POST = forPhone<Ctx>(async (req, ctx) => {
  const id = await idOf(ctx, "plan")
  const { clientId, ...log } = await bodyOf(req)
  await Promise.all([planExists("programs", id), mustExist("client", String(clientId))])
  // logWorkout checks the shape of it.
  check(await logWorkout(id, log as LogInput, String(clientId)))
})
