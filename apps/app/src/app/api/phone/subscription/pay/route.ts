import { getScope, getUser } from "@/lib/dal"
import { bodyOf, forPhone, PhoneError } from "@/lib/phone"
import { agreedSeats } from "@/lib/phone-seats"
import { refreshPlan, startPlanInApp } from "@/lib/practice-billing"

/** What the app needs to take the first payment for going Pro. Nothing to pay with means it's already running. */
export const POST = forPhone(async (req) => {
  const { reserved } = await agreedSeats(await bodyOf(req))
  const [{ workspace }, user] = await Promise.all([getScope(), getUser()])
  const made = await startPlanInApp(workspace, user.email, reserved)
  if (made === "processing") throw new PhoneError(409, "Your payment is still going through. Try again in a minute or two. You won’t be charged twice.")
  return { pay: made === "live" ? null : made }
})

/** Whether they've paid, straight from Stripe. */
export const GET = forPhone(async () => ({ live: await refreshPlan((await getScope()).wsId) }))
