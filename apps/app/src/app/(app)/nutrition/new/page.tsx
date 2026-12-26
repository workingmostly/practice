import { Suspense } from "react"
import type { Metadata } from "next"
import { PageBody, PageHeader } from "@/components/page-header"
import { PlanEditor } from "@/components/nutrition/plan-editor"
import { Skeleton } from "@/components/ui/skeleton"
import { DIET_TEMPLATES, NUTRITION_TEMPLATES } from "@/lib/nutrition-templates"
import { listReading } from "@/lib/data/content"
import { listSupplements } from "@/lib/data/supplements"
import { getScope } from "@/lib/dal"
import { toOffers } from "@/lib/offers"
import { createPlan } from "../actions"

export const metadata: Metadata = { title: "New nutrition plan" }

export default function Page({ searchParams }: PageProps<"/nutrition/new">) {
  return (
    <>
      <PageHeader crumbs={[{ label: "Nutrition", href: "/nutrition" }]} title="New plan" />
      <PageBody>
        <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}><NewPlan searchParams={searchParams} /></Suspense>
      </PageBody>
    </>
  )
}

/** `?template=` starts it from one of ours, and `?set=` from a supplement set, with no food in it until they add some. */
async function NewPlan({ searchParams }: Pick<PageProps<"/nutrition/new">, "searchParams">) {
  const [{ template, set }, library, supplements, { workspace }] = await Promise.all([searchParams, listReading(), listSupplements(), getScope()])
  const from = [...NUTRITION_TEMPLATES, ...DIET_TEMPLATES].find((t) => t.key === template)
  const s = supplements.stacks.find((x) => x.id === set)
  return <PlanEditor key={from?.key ?? s?.id ?? "blank"} action={createPlan} template={from} set={from ? undefined : s} supplements={supplements} library={library} offers={toOffers(workspace.coaches)} practice={{ name: workspace.name, accent: workspace.profile_accent }} />
}
