import { changePlanEnding, changeSeats, payWithSavedCard } from "@/app/(app)/settings/plan-actions"
import { cardConfigured } from "@/lib/checkout"
import { getScope } from "@/lib/dal"
import { getPlan } from "@/lib/data/plan"
import { formatDay } from "@/lib/format"
import { bodyOf, check, forPhone, PhoneError, unknownChange } from "@/lib/phone"
import { agreedSeats } from "@/lib/phone-seats"
import { CAP_PENCE, cardName, nextBill, planCost, planProblem, roomFor, roomLimits, SEAT_PENCE, seatsLine } from "@/lib/plan"
import { planBills, refreshPlan } from "@/lib/practice-billing"

/** What the practice pays Practice, as on Settings → Subscription. */
export const GET = forPhone(async () => {
  const { wsId, workspace } = await getScope()
  // They may have just paid, or changed their card, somewhere else.
  if (cardConfigured()) await refreshPlan(wsId).catch((e) => console.error("refreshPlan", e instanceof Error ? e.message : e))
  const plan = await getPlan()
  const day = (iso: string) => formatDay(iso, workspace.timezone)
  const bills = plan.live || plan.ended ? await planBills(wsId) : []
  const shared = {
    live: plan.live, unlimited: plan.unlimited, owner: plan.owner, active: plan.active,
    bills: bills.map((b) => ({ id: b.id, day: day(b.at), amount: b.pence, paid: b.status === "paid", link: b.url })),
    card: plan.card ? cardName(plan.card) : null,
    // For the app's card form. It's public: it's in the website's too.
    stripeKey: cardConfigured() ? process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY! : null,
  }
  // Nothing to pay and no end of seats, which JSON has no number for.
  if (plan.unlimited) return { ...shared, seats: null }
  const room = roomFor(plan.active, plan.reserved, plan.free), cost = plan.live ? planCost(plan.active, plan.reserved, plan.free) : 0
  return {
    ...shared,
    seats: { free: plan.free, now: plan.over ? plan.free : room, ...roomLimits(plan), each: SEAT_PENCE, cap: CAP_PENCE, cost, /** The next bill, after any money off. */ due: nextBill(cost, plan.credit).due, about: seatsLine(plan, room) },
    problem: planProblem(plan), pastDue: plan.pastDue, endsOn: plan.endsOn ? day(plan.endsOn) : null, renewsOn: plan.renewsOn ? day(plan.renewsOn) : null,
  }
})

/** Changes how many seats they have in all, or goes Pro on the card they've saved. `paid` is false when that card can't be charged like this and needs entering again: nothing was taken. */
export const POST = forPhone(async (req) => {
  const { plan, reserved } = await agreedSeats(await bodyOf(req))
  if (plan.live) { check(await changeSeats(reserved)); return { paid: true } }
  const res = await payWithSavedCard(0, reserved)
  if (res.state === "error") throw new PhoneError(422, res.error)
  return { paid: res.state === "paid" }
})

/** Cancels at the end of the month they've paid for, or takes that back. */
export const PATCH = forPhone(async (req) => {
  const { ending } = await bodyOf(req)
  if (typeof ending !== "boolean") throw unknownChange()
  check(await changePlanEnding(ending))
})
