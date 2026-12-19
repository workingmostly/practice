import type { Metadata } from "next"
import { PageBody, PageHeader } from "@/components/page-header"
import { PlanForm } from "@/components/programs/plan-form"
import { createPlan } from "../actions"

export const metadata: Metadata = { title: "New nutrition plan" }

export default function Page() {
  return (
    <>
      <PageHeader crumbs={[{ label: "Nutrition", href: "/nutrition" }]} title="New plan" />
      <PageBody className="max-w-2xl">
        <PlanForm action={createPlan} submitLabel="Create plan" />
      </PageBody>
    </>
  )
}
