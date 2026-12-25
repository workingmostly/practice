"use client"

import { Users } from "lucide-react"
import { toast } from "sonner"
import { giveStack } from "@/app/(app)/nutrition/supplements/actions"
import { PickDialog } from "@/components/content/pick-dialog"
import { EmptyState } from "@/components/empty-state"

/** Choose which clients get a supplement plan. */
export function AssignPlan({ plan, clients, onClose }: { plan: { id: string; name: string }; clients: { id: string; name: string }[]; onClose: () => void }) {
  return (
    <PickDialog
      title={`Assign “${plan.name}”`} description="Each client gets their own copy to adjust. Anything they already take stays as it is." search="Search clients" verb="Assign to"
      options={clients} empty={<EmptyState icon={Users} title="No clients yet" size="compact" className="py-5" />}
      onPick={async (ids) => {
        const res = await giveStack(plan.id, ids)
        if (res.error) throw new Error(res.error)
        toast.success(`Assigned to ${ids.length} client${ids.length === 1 ? "" : "s"}`)
      }}
      onClose={onClose}
    />
  )
}
