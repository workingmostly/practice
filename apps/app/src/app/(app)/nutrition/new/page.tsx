import { Suspense } from "react"
import type { Metadata } from "next"
import { PageBody, PageHeader } from "@/components/page-header"
import { PlanEditor } from "@/components/nutrition/plan-editor"
import { DIET_TEMPLATES, NUTRITION_TEMPLATES } from "@/lib/nutrition-templates"
import { listReading } from "@/lib/data/content"
import { listSupplements } from "@/lib/data/supplements"
import { toDraft } from "@/lib/plan-draft"
import { fromTemplate } from "@/lib/supplements"
import { getScope } from "@/lib/dal"
import { toOffers } from "@/lib/offers"
import { createPlan } from "../actions"
import { NutritionEditorSkeleton } from "@/components/skeletons/plans"

export const metadata: Metadata = { title: "New nutrition plan" }

export default function Page({ searchParams }: PageProps<"/nutrition/new">) {
  return (
    <>
      <PageHeader crumbs={[{ label: "Nutrition", href: "/nutrition" }]} title="New plan" />
      <PageBody>
        <Suspense fallback={<NutritionEditorSkeleton />}><NewPlan searchParams={searchParams} /></Suspense>
      </PageBody>
    </>
  )
}

/** `?template=` starts it from one of ours, and `?from=` from one of the coach's own. */
async function NewPlan({ searchParams }: Pick<PageProps<"/nutrition/new">, "searchParams">) {
  const [{ template, from }, library, supplements, { supabase, wsId, workspace }] = await Promise.all([searchParams, listReading(), listSupplements(), getScope()])
  const ours = [...NUTRITION_TEMPLATES, ...DIET_TEMPLATES].find((t) => t.key === template)
  const pills = typeof template === "string" ? fromTemplate(template) : undefined
  const own = typeof from === "string" && /^[0-9a-f-]{36}$/.test(from) ? (await supabase.from("nutrition_plans").select("*").eq("workspace_id", wsId).eq("id", from).maybeSingle()).data : null
  const start = own ? { ...toDraft(own), is_template: false } : pills ? { name: pills.name, supplements: pills.items, no_diary: true } : undefined
  return <PlanEditor key={own?.id ?? (typeof template === "string" ? template : "blank")} action={createPlan} template={ours} start={start} supplements={supplements} library={library} offers={toOffers(workspace.coaches)} practice={{ name: workspace.name, accent: workspace.profile_accent }} />
}
