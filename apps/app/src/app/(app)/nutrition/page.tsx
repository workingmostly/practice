import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ExternalLink, Plus } from "lucide-react"
import { AppsCallout } from "@/components/apps/apps-callout"
import { PageHeader } from "@/components/page-header"
import { MacroSplit } from "@/components/nutrition/macro-split"
import { NutritionTemplates } from "@/components/nutrition/nutrition-templates"
import { ArchivedPlans, NoPlans, PlanCard, PlanGrid, PlanPeople, YourPlans } from "@/components/plans/plan-cards"
import { Button } from "@/components/ui/button"
import { SupplementGlance } from "@/components/supplements/supplement-rows"
import { listPlans } from "@/lib/data/programs"
import { getOffers } from "@/lib/nav-meta"
import { extrasText, toExtras } from "@/lib/plan-extras"
import { toItems } from "@/lib/supplements"
import { CalloutSkeleton, PlansSkeleton, TemplatesSkeleton } from "@/components/skeletons/plans"

export const metadata: Metadata = { title: "Nutrition" }

/**
 * Nutrition: the coach's plans, their own templates, and Practice's ready-made ones. A plan is what a client gets, with food,
 * supplements or both in it. The supplement library opens from inside a plan, as the exercise library does in Training.
 */
export default function Page() {
  return (
    <>
      <PageHeader title="Nutrition" actions={<Button size="sm" asChild><Link href="/nutrition/new"><Plus /> New plan</Link></Button>} />
      <div className="grid gap-10 px-4 py-5 sm:px-6 sm:py-6">
        <Suspense fallback={<CalloutSkeleton area="nutrition" />}><Callout /></Suspense>
        <Suspense fallback={<PlansSkeleton />}><Plans /></Suspense>
        <Suspense fallback={<TemplatesSkeleton />}><Ready /></Suspense>
      </div>
    </>
  )
}

const Callout = async () => <AppsCallout area="nutrition" offers={await getOffers()} />
const Ready = async () => <NutritionTemplates offers={await getOffers()} />

type Plan = Awaited<ReturnType<typeof listPlans>>[number]

async function Plans() {
  const plans = await listPlans()
  const mine = plans.filter((p) => !p.is_template && !p.archived_at)
  const templates = plans.filter((p) => p.is_template && !p.archived_at)
  const archived = plans.filter((p) => p.archived_at)
  return (
    <div className="grid gap-10">
      <YourPlans>{mine.length ? <PlanList items={mine} /> : <NoPlans>Start from one of the templates below, or make your own.</NoPlans>}</YourPlans>
      {templates.length ? <YourPlans title="Your templates"><PlanList items={templates} /></YourPlans> : null}
      {archived.length ? <ArchivedPlans count={archived.length}><PlanList items={archived} /></ArchivedPlans> : null}
    </div>
  )
}

function PlanList({ items }: { items: Plan[] }) {
  return (
    <PlanGrid>
      {items.map((p) => (
        <PlanCard
          key={p.id} href={`/nutrition/${p.id}`} template={p.is_template}
          name={<>{p.name}{p.link_url ? <ExternalLink aria-label="Links to a full plan" className="ml-1.5 inline size-3 text-muted-foreground" /> : null}</>}
          footer={p.is_template && !p.clients.length ? "Start new plans from it" : <PlanPeople clients={p.clients} />}
          action={p.is_template ? <Button asChild size="sm" variant="outline"><Link href={`/nutrition/new?from=${p.id}`} aria-label={`New plan from ${p.name}`}><Plus className="size-3" /> New plan</Link></Button> : null}
        >
          <Inside plan={p} />
        </PlanCard>
      ))}
    </PlanGrid>
  )
}

/** Its macros, and what else it has. One that's only supplements shows those instead. */
function Inside({ plan: p }: { plan: Plan }) {
  const extras = toExtras(p.extras), supplements = toItems(p.supplements)
  const food = p.calories || p.protein_g || p.carbs_g || p.fat_g
  if (supplements.length && !food) return <><SupplementGlance items={supplements} /><Extra text={extrasText(extras)} /></>
  return (
    <>
      <MacroSplit unit="g" calories={p.calories} protein={p.protein_g} carbs={p.carbs_g} fat={p.fat_g} />
      {supplements.length ? <div className="mt-3.5"><SupplementGlance items={supplements} /></div> : null}
      <Extra text={extrasText(extras)} />
    </>
  )
}

const Extra = ({ text }: { text: string }) => (text ? <p className="mt-2.5 text-xs text-muted-foreground">Plus {text.charAt(0).toLowerCase()}{text.slice(1)}</p> : null)
