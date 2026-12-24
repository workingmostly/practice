import Link from "next/link"
import { TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { planCost, pounds, roomFor, type Plan } from "@/lib/plan"
import { SeatRing } from "./seat-meter"

/** Something about the plan the coach needs to sort out, or nothing. */
export function planProblem(plan: Plan): string | null {
  if (plan.pastDue) return "Your last payment for Practice didn't go through. Check your card so you can keep adding clients."
  if (plan.over) return `You have ${plan.active} active clients and ${plan.free} free seats. Go Pro to add or reactivate clients.`
  return null
}

/**
 * How many seats are taken, in the page's top bar. Opens the Plan page. With seats to fill, or only
 * the free ones, a ring shows how full they are; otherwise the plan grows with them, so it's the count
 * and the price.
 */
export function PlanUsage({ plan }: { plan: Plan }) {
  const { active, free, live, reserved } = plan
  if (planProblem(plan)) return null // PlanNotice says it instead.
  if (plan.unlimited) {
    return (
      <Button asChild size="sm" variant="ghost" className="font-normal text-muted-foreground tabular-nums">
        <Link href="/settings?tab=subscription" title="See your subscription">{active} active<span className="hidden sm:inline"> · Unlimited</span></Link>
      </Button>
    )
  }
  const room = roomFor(active, reserved, free)
  const grows = live && room === active
  const cost = live ? `${pounds(planCost(active, reserved, free))} a month` : "Free"
  return (
    <Button asChild size="sm" variant="ghost" className="font-normal text-muted-foreground tabular-nums">
      <Link href="/settings?tab=subscription" title={`${cost}. See your subscription`} aria-label={`${grows ? `${active} active clients` : `${active} of ${room} ${live ? "seats" : "free seats"} taken`}. ${cost}. See your subscription`}>
        {grows ? <span>{active} active<span className="hidden sm:inline"> · {cost}</span></span> : (
          <>
            <SeatRing active={active} reserved={reserved} free={free} />
            <span className="sm:hidden">{active}/{room}</span>
            <span className="hidden sm:inline">{active} of {room} {live ? "seats" : "free seats"}</span>
          </>
        )}
      </Link>
    </Button>
  )
}

/** Above the clients list, only when the plan needs sorting out. */
export function PlanNotice({ plan }: { plan: Plan }) {
  const problem = planProblem(plan)
  if (!problem) return null
  return (
    <Link href="/settings?tab=subscription" className="flex items-center gap-4 border-b border-hairline px-4 py-2.5 text-sm hover:bg-muted/40 sm:px-6">
      <span className="flex min-w-0 flex-1 items-start gap-1.5"><TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />{problem}</span>
      <span className="shrink-0 font-medium">{plan.pastDue ? "Change card" : "Go Pro"}</span>
    </Link>
  )
}

/** The same problem, on Home, where they'll see it first. */
export function PlanAlert({ plan }: { plan: Plan }) {
  const problem = planProblem(plan)
  if (!problem) return null
  return (
    <Link href="/settings?tab=subscription" className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
      <span className="flex-1">{problem}</span>
      <span className="shrink-0 font-medium">{plan.pastDue ? "Change card" : "Go Pro"}</span>
    </Link>
  )
}
