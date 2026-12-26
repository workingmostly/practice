import { Figure } from "@/components/plan/figure"
import { getScope } from "@/lib/dal"
import { getPlan } from "@/lib/data/plan"
import { getReferrals } from "@/lib/data/referrals"
import { formatDay } from "@/lib/format"
import { pounds } from "@/lib/plan"
import { referralLink, referralProgress, REFERRALS_NEEDED, REWARD_PENCE } from "@/lib/referrals"
import { ReferralLink } from "./referral-link"

/** Settings → Referrals: the link to share, how many coaches have joined with it, and how far off the next reward is. */
export async function ReferralsPage() {
  const [{ workspace }, plan, { joined, paid, earned, waiting }] = await Promise.all([getScope(), getPlan(), getReferrals()])
  const off = pounds(REWARD_PENCE), { done, left } = referralProgress(paid)
  const onProfile = workspace.profile_published && (workspace.profile_powered_by || !plan.live)
  // Anything that's still to come off, and when.
  const due = plan.unlimited ? null
    : waiting && !plan.live ? `You have ${pounds(waiting)} to come off your bills when you go Pro.`
    : plan.credit && plan.renewsOn ? `You have ${pounds(plan.credit)} off, starting with your next bill on ${formatDay(plan.renewsOn, workspace.timezone)}.`
    : null
  return (
    <section className="grid gap-4">
      <div>
        <h2 className="font-semibold">Refer a coach</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {plan.unlimited ? "Know a coach who’d like Practice? Send them your link." : `Get ${off} off your bill for every ${REFERRALS_NEEDED} coaches who join with your link and go Pro.`}
        </p>
      </div>
      <div className="divide-y divide-hairline rounded-xl border border-hairline">
        <div className="grid gap-2 p-4 sm:p-5">
          <p className="text-sm font-medium">Your link</p>
          <ReferralLink link={referralLink(workspace.handle)} />
          {onProfile ? <p className="text-sm text-muted-foreground">It’s also at the bottom of your public profile.</p> : null}
        </div>
        <div className="grid gap-6 p-4 sm:p-5">
          {plan.unlimited ? null : (
            <div className="grid gap-2.5 text-sm">
              <p><span className="font-medium">{left} more</span> to go Pro for {earned ? "your next " : ""}{off} off</p>
              <div aria-hidden className="grid grid-flow-col gap-1">
                {Array.from({ length: REFERRALS_NEEDED }, (_, i) => <span key={i} className={i < done ? "h-1.5 rounded-full bg-foreground" : "h-1.5 rounded-full bg-muted"} />)}
              </div>
              <p className="text-muted-foreground">{due ?? "A coach counts once they’ve paid their first bill."}</p>
            </div>
          )}
          <dl className="flex gap-10 sm:gap-14">
            <Figure label="Signed up" value={String(joined)} />
            <Figure label="Gone Pro" value={String(paid)} />
            {plan.unlimited ? null : <Figure label="Earned" value={pounds(earned)} />}
          </dl>
        </div>
      </div>
    </section>
  )
}
