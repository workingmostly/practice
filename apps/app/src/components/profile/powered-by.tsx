"use client"

import { askPlan } from "@/components/plan/plan-gate"
import { Switch } from "@/components/ui/switch"
import type { Plan } from "@/lib/plan"

/** "Powered by Practice" under the profile: on unless a coach on Pro turns it off. On the free plan, turning it off offers Pro. */
export function PoweredBy({ shown, plan, onChange }: { shown: boolean; plan: Plan; onChange: (shown: boolean) => void }) {
  const change = (on: boolean) => {
    if (plan.live) return onChange(on)
    askPlan({
      gate: plan.over ? { kind: "upgrade", active: plan.active, adding: 0, free: plan.free } : { kind: "add", active: plan.active, adding: 0, free: plan.free, reserved: 0, live: false, nextBill: null },
      go: () => onChange(false),
    })
  }
  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor="powered-by" className="text-sm">
        <span className="font-medium">Show “Powered by Practice”</span>
        {plan.live ? null : <span className="text-muted-foreground"> · Hide it with Pro</span>}
      </label>
      <Switch live id="powered-by" checked={shown || !plan.live} disabled={!plan.live && !plan.owner} onCheckedChange={change} />
    </div>
  )
}
