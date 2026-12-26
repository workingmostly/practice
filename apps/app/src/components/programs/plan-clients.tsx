"use client"

import { assignPlanTo, unassignPlan } from "@/app/(app)/nutrition/actions"
import { CopyNutritionLink } from "@/components/nutrition/copy-link"
import { AssignClients } from "./assign-clients"

export function PlanClients({ planId, onPlan, clients }: {
  planId: string
  onPlan: { id: string; name: string; avatar_url: string | null; since: string; link: string }[]
  clients: { id: string; name: string }[]
}) {
  return (
    <AssignClients
      noun="plan"
      assigned={onPlan}
      actions={(p) => <CopyNutritionLink icon name={p.name} link={onPlan.find((o) => o.id === p.id)?.link ?? ""} />}
      clients={clients}
      onAssign={(ids, choice) => assignPlanTo(planId, ids, choice)}
      onRemove={(id) => unassignPlan(planId, id)}
    />
  )
}
