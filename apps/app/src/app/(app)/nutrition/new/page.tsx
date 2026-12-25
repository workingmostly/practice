import { Suspense } from "react"
import type { Metadata } from "next"
import { PageBody, PageHeader } from "@/components/page-header"
import { PlanForm } from "@/components/programs/plan-form"
import { Skeleton } from "@/components/ui/skeleton"
import { DIET_TEMPLATES, NUTRITION_TEMPLATES } from "@/lib/nutrition-templates"
import { listReading } from "@/lib/data/content"
import { createPlan } from "../actions"

export const metadata: Metadata = { title: "New nutrition plan" }

export default function Page({ searchParams }: PageProps<"/nutrition/new">) {
  return (
    <>
      <PageHeader crumbs={[{ label: "Nutrition", href: "/nutrition" }, { label: "Food", href: "/nutrition" }]} title="New plan" />
      <PageBody className="max-w-2xl">
        <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}><NewPlan searchParams={searchParams} /></Suspense>
      </PageBody>
    </>
  )
}

/** `?template=` starts it from one of ours. */
async function NewPlan({ searchParams }: Pick<PageProps<"/nutrition/new">, "searchParams">) {
  const [{ template }, library] = await Promise.all([searchParams, listReading()])
  const from = [...NUTRITION_TEMPLATES, ...DIET_TEMPLATES].find((t) => t.key === template)
  return <PlanForm key={from?.key ?? "blank"} action={createPlan} template={from} library={library} submitLabel="Create plan" />
}
