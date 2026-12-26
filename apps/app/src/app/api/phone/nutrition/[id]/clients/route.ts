import { assignPlanTo, unassignPlan } from "@/app/(app)/nutrition/actions"
import { bodyOf, check, forPhone, idOf, mustExist } from "@/lib/phone"
import { planExists } from "@/lib/phone-plans"
import { CHOICES } from "@/lib/supplements"

type Ctx = RouteContext<"/api/phone/nutrition/[id]/clients">

async function read(req: Request, ctx: Ctx) {
  const id = await idOf(ctx, "plan"), b = await bodyOf(req), clientId = String(b.clientId)
  await Promise.all([planExists("nutrition_plans", id), mustExist("client", clientId)])
  return { id, clientId, choice: CHOICES.find((c) => c === b.choice) }
}

/** `ask` comes back true, and nothing has changed, when they already take supplements and the plan has some of its own. */
export const POST = forPhone<Ctx>(async (req, ctx) => {
  const { id, clientId, choice } = await read(req, ctx)
  return { ask: Boolean(check(await assignPlanTo(id, [clientId], choice)).ask) }
})

export const DELETE = forPhone<Ctx>(async (req, ctx) => {
  const { id, clientId } = await read(req, ctx)
  await unassignPlan(id, clientId)
})
