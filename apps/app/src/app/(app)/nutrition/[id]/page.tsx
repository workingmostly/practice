import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PageBody, PageHeader, TitleSkeleton } from "@/components/page-header"
import { PlanClients } from "@/components/programs/plan-clients"
import { PlanEditor } from "@/components/nutrition/plan-editor"
import { listReading } from "@/lib/data/content"
import { listSupplements } from "@/lib/data/supplements"
import { getPlan } from "@/lib/data/programs"
import { getScope } from "@/lib/dal"
import { toOffers } from "@/lib/offers"
import { updatePlan } from "../actions"
import { NutritionEditorSkeleton } from "@/components/skeletons/plans"

export const metadata: Metadata = { title: "Nutrition plan" }

const CRUMBS = [{ label: "Nutrition", href: "/nutrition" }]

export default function Page({ params }: PageProps<"/nutrition/[id]">) {
  return (
    <Suspense fallback={<><PageHeader crumbs={CRUMBS} title={<TitleSkeleton />} /><PageBody><NutritionEditorSkeleton clients /></PageBody></>}>
      <Plan params={params} />
    </Suspense>
  )
}

async function Plan({ params }: { params: PageProps<"/nutrition/[id]">["params"] }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const [data, library, supplements, { workspace }] = await Promise.all([getPlan(id), listReading(), listSupplements(), getScope()])
  if (!data) notFound()
  return (
    <>
      <PageHeader crumbs={CRUMBS} title={data.plan.name} />
      <PageBody>
        <PlanEditor
          key={id} action={updatePlan.bind(null, id)} plan={data.plan} library={library} supplements={supplements} offers={toOffers(workspace.coaches)} practice={{ name: workspace.name, accent: workspace.profile_accent }}
          aside={<PlanClients planId={id} onPlan={data.onPlan} clients={data.clients} />}
        />
      </PageBody>
    </>
  )
}
