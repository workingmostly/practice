import { assignProgramTo, unassignProgram } from "@/app/(app)/training/actions"
import { bodyOf, forPhone, idOf, mustExist, PhoneError } from "@/lib/phone"
import { currentPrograms, planExists } from "@/lib/phone-plans"

type Ctx = RouteContext<"/api/phone/training/[id]/clients">

async function both(req: Request, ctx: Ctx) {
  const id = await idOf(ctx, "plan"), clientId = String((await bodyOf(req)).clientId)
  await Promise.all([planExists("programs", id), mustExist("client", clientId)])
  return { id, clientId }
}

export const POST = forPhone<Ctx>(async (req, ctx) => {
  const { id, clientId } = await both(req, ctx)
  await assignProgramTo(id, [clientId])
  if ((await currentPrograms([clientId])).get(clientId)?.id !== id) throw new PhoneError(422, "Couldn’t assign the plan. Please try again.")
})

export const DELETE = forPhone<Ctx>(async (req, ctx) => {
  const { id, clientId } = await both(req, ctx)
  await unassignProgram(id, clientId)
})
