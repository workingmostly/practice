import { Suspense } from "react"
import Link from "next/link"
import { ExternalLink } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { cardConfigured } from "@/lib/checkout"
import { getScope } from "@/lib/dal"
import { getPlan } from "@/lib/data/plan"
import { formatDay } from "@/lib/format"
import { CAP_PENCE, cardName, LEAST_SEATS, planCost, pounds, roomFor, SEAT_PENCE, type Plan } from "@/lib/plan"
import { planBills, refreshPlan } from "@/lib/practice-billing"
import { ClimateLink } from "./climate-note"
import { PaymentCard } from "./payment-card"
import { AddSeatsButton, CancelPlan, KeepPlan, PortalButton, RemoveSeatsButton } from "./plan-buttons"
import { ProBadge } from "./pro-badge"
import { ProBenefits } from "./pro-benefits"
import { ProCard } from "./pro-card"
import { planProblem } from "./plan-strip"
import { SeatMeter } from "./seat-meter"

/** Settings → Subscription: what the practice pays Practice, what for, and everything to change it. */
export async function PlanPage() {
  const { workspace, wsId } = await getScope()
  // They may have just come back from changing their card on Stripe's page.
  if (cardConfigured()) await refreshPlan(wsId).catch((e) => console.error("refreshPlan", e instanceof Error ? e.message : e))
  const plan = await getPlan()
  if (plan.unlimited) return <Unlimited plan={plan} bills={plan.ended ? planBills(wsId) : null} day={(iso) => formatDay(iso, workspace.timezone)} />
  const day = (iso: string) => formatDay(iso, workspace.timezone)
  const bills = plan.live || plan.ended ? planBills(wsId) : null
  const problem = planProblem(plan)
  const room = roomFor(plan.active, plan.reserved, plan.free)
  const empty = plan.live ? room - Math.max(plan.active, plan.free + LEAST_SEATS) : 0
  const cost = plan.live ? planCost(plan.active, plan.reserved, plan.free) : 0
  return (
    <div className="grid gap-8">
      <div className="grid gap-3 md:grid-cols-[1.5fr_1fr]">
      <section className="flex flex-col rounded-xl border border-hairline">
        <div className="grid gap-5 p-4 sm:p-5">
          <h2 className="font-semibold">{plan.live ? <ProBadge className="flex" /> : "Free"}</h2>
          {problem ? <p role="alert" className="text-sm text-destructive">{problem}</p> : null}
          {plan.endsOn ? <p className="text-sm">Pro ends on {day(plan.endsOn)}.</p> : null}
          <dl className="grid grid-cols-2 gap-4">
            <Figure label="Seats taken" value={String(plan.active)} of={plan.over ? plan.free : room} />
            <Figure label="Total each month" value={pounds(cost)} />
          </dl>
          <SeatMeter active={plan.active} reserved={plan.reserved} free={plan.free} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{seatsLine(plan, room)}</p>
            {plan.owner && plan.live ? (
              <span className="flex flex-wrap gap-1">
                {plan.pastDue ? null : plan.endsOn ? <KeepPlan /> : (
                  <>
                    {empty ? <RemoveSeatsButton plan={plan} /> : null}
                    {/* At the most they'll ever pay, more clients are free anyway. */}
                    {cost < CAP_PENCE ? <AddSeatsButton plan={plan} /> : null}
                  </>
                )}
              </span>
            ) : null}
          </div>
        </div>
        {plan.live ? <div className="mt-auto border-t border-hairline px-4 py-3 sm:px-5"><ClimateLink /></div> : null}
      </section>
      <PaymentMethod plan={plan} next={plan.live && plan.renewsOn && !plan.endsOn ? `Next bill: ${pounds(cost)} on ${day(plan.renewsOn)}` : null} />
      </div>

      {plan.live ? <ProBenefits plan={plan} /> : <ProCard free={plan.free} action={plan.owner ? <AddSeatsButton plan={plan} /> : null} />}

      {bills ? <Invoices bills={bills} day={day} action={plan.owner ? <PortalButton /> : null} /> : null}

      {plan.live && plan.owner && plan.renewsOn ? <div className="-ml-2.5"><CancelPlan active={plan.active} free={plan.free} until={day(plan.renewsOn)} /></div> : null}
    </div>
  )
}

/** For a practice that was given everything: what it has, and nothing to pay or manage. */
function Unlimited({ plan, bills, day }: { plan: Plan; bills: Pending | null; day: (iso: string) => string }) {
  return (
    <div className="grid max-w-2xl gap-8">
      <section className="grid gap-5 rounded-xl border border-hairline p-4 sm:p-5">
        <div>
          <ProBadge className="flex" />
          <h2 className="mt-3 text-xl font-semibold tracking-tight">It&apos;s all yours, free</h2>
          <p className="mt-1 text-sm text-muted-foreground">Unlimited clients and everything in Pro, on us. Thank you for helping Practice grow.</p>
        </div>
        <dl className="grid grid-cols-2 gap-4">
          <Figure label="Active clients" value={String(plan.active)} />
          <Figure label="Total each month" value={pounds(0)} />
        </dl>
      </section>
      <ProBenefits plan={plan} />
      {bills ? <Invoices bills={bills} day={day} /> : null}
    </div>
  )
}

function Invoices({ bills, day, action }: { bills: Pending; day: (iso: string) => string; action?: React.ReactNode }) {
  return (
    <section className="grid gap-4">
      <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">Invoices</h2>{action}</div>
      <div className="divide-y divide-hairline rounded-xl border border-hairline text-sm">
        <Suspense fallback={<div className="p-4"><Skeleton className="h-5 w-full" /></div>}><Bills bills={bills} day={day} /></Suspense>
      </div>
    </section>
  )
}

/** What the seats are made of, and how the price moves. */
function seatsLine({ live, reserved, active, free }: Plan, room: number) {
  if (!live) return `Your first ${free} seats are always free.`
  if (planCost(active, reserved, free) === CAP_PENCE) return "You're at the most you'll ever pay. Any more clients are free."
  const made = room > free ? `${free} free, ${room - free} at ${pounds(SEAT_PENCE)} each. ` : ""
  return made + (reserved >= active - free ? "Pause a client and their seat is free for someone else." : "Pause a client and you stop paying for them.")
}

/** The card that pays Practice, beside what it pays for. It can be added before there's anything to pay. */
function PaymentMethod({ plan, next }: { plan: Plan; next: string | null }) {
  const { card, owner, pastDue } = plan
  return (
    <section id="payment-method" className="flex scroll-mt-20 flex-col gap-4 rounded-xl border border-hairline p-4 sm:p-5">
      <h2 className="font-semibold">Payment method</h2>
      <div className="flex items-center gap-3">
        <PaymentCard card={card} />
        <div className="min-w-0 text-sm">
          <p className="font-medium">{card ? cardName(card) : "No card saved"}</p>
          <p className={pastDue ? "text-destructive" : "text-muted-foreground"}>
            {pastDue ? "Your last payment failed." : !card ? "Add one now, or when you go Pro." : next ?? (plan.endsOn ? "You won't be charged again." : "Nothing to pay for now.")}
          </p>
        </div>
      </div>
      {owner ? <div><PortalButton card saved={Boolean(card)} primary={pastDue} /></div> : null}
      <p className="mt-auto text-sm text-muted-foreground">
        Only for paying Practice. How clients pay you is in{" "}
        <Link href="/billing?tab=methods" className="underline underline-offset-2">Billing</Link>.
      </p>
    </section>
  )
}

function Figure({ label, value, of }: { label: string; value: string; of?: number }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
        {value}{of === undefined ? null : <span className="text-base font-normal tracking-normal text-muted-foreground"> of {of}</span>}
      </dd>
    </div>
  )
}

type Pending = ReturnType<typeof planBills>

async function Bills({ bills, day }: { bills: Pending; day: (iso: string) => string }) {
  const past = await bills
  if (!past.length) return <p className="px-4 py-3 text-muted-foreground sm:px-5">No invoices yet.</p>
  return past.map((i) => (
    <div key={i.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
      <span className="flex-1">{day(i.at)}</span>
      {i.status !== "paid" ? <span className="text-destructive">Not paid</span> : null}
      <span className="tabular-nums">{pounds(i.pence)}</span>
      {i.url ? <a href={i.url} target="_blank" rel="noreferrer" aria-label={`Invoice from ${day(i.at)}`} className="text-muted-foreground hover:text-foreground"><ExternalLink className="size-4" /></a> : <span className="size-4" />}
    </div>
  ))
}
