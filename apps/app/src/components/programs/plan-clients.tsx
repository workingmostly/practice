"use client"

import { assignPlanTo, unassignPlan } from "@/app/(app)/nutrition/actions"
import { AssignClients } from "./assign-clients"

export function PlanClients({ planId, onPlan, clients }: {
  planId: string
  onPlan: { id: string; name: string; avatar_url: string | null; since: string }[]
  clients: { id: string; name: string }[]
}) {
  return (
    <AssignClients
      noun="plan"
      assigned={onPlan}
      clients={clients}
      onAssign={(ids) => assignPlanTo(planId, ids)}
      onRemove={(id) => unassignPlan(planId, id)}
    />
  )
}
