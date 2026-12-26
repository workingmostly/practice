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
import { Skeleton } from "@/components/ui/skeleton"
import { SupplementGlance } from "@/components/supplements/supplement-rows"
import { SupplementDirectory } from "@/components/supplements/supplement-directory"
import { listPlans } from "@/lib/data/programs"
import { listSupplements } from "@/lib/data/supplements"
import { getOffers } from "@/lib/nav-meta"
import { coachesFood, type Offers } from "@/lib/offers"
import { extrasText, toExtras } from "@/lib/plan-extras"
import { toItems } from "@/lib/supplements"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Nutrition" }

/** Plans are what clients get, with food, supplements or both in them. Supplements is what there is to put in one. */
const TABS = [{ v: "plans", l: "Plans", href: "/nutrition" }, { v: "supplements", l: "Supplements", href: "/nutrition?tab=supplements" }] as const

export default function Page({ searchParams }: PageProps<"/nutrition">) {
  return (
    <Suspense fallback={<><PageHeader title="Nutrition" /><Loading /></>}>
      <Nutrition searchParams={searchParams} />
    </Suspense>
  )
}

async function Nutrition({ searchParams }: Pick<PageProps<"/nutrition">, "searchParams">) {
  const [{ tab }, offers] = await Promise.all([searchParams, getOffers()])
  // Supplements has its own tab only for coaches who give them.
  const takes = offers.includes("supplements"), supplements = takes && tab === "supplements"
  return (
    <>
      <PageHeader
        title="Nutrition"
        actions={supplements
          ? <Button size="sm" asChild><Link href="/nutrition/supplements/new"><Plus /> New set</Link></Button>
          : <Button size="sm" asChild><Link href="/nutrition/new"><Plus /> New plan</Link></Button>}
      >
        {takes ? (
          <nav className="flex gap-5 px-4 sm:px-6">
            {TABS.map((t) => {
              const on = (t.v === "supplements") === supplements
              return <Link key={t.v} href={t.href} aria-current={on ? "page" : undefined} className={cn("-mb-px border-b-2 py-2.5 text-sm font-medium", on ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>{t.l}</Link>
            })}
          </nav>
        ) : null}
      </PageHeader>
      {supplements ? <Suspense key="supplements" fallback={<Loading />}><Supplements /></Suspense> : (
        <div className="grid gap-10 px-4 py-5 sm:px-6 sm:py-6">
          <AppsCallout area="nutrition" offers={offers} />
          <Suspense key="plans" fallback={<Cards />}><Plans offers={offers} /></Suspense>
          {coachesFood(offers) ? <NutritionTemplates offers={offers} /> : null}
        </div>
      )}
    </>
  )
}

const Cards = () => <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">{[0, 1].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
const Loading = () => <div className="px-4 py-5 sm:px-6 sm:py-6"><Cards /></div>

async function Supplements() {
  const { stacks, own } = await listSupplements()
  return <SupplementDirectory stacks={stacks} own={own} />
}

type Plan = Awaited<ReturnType<typeof listPlans>>[number]

async function Plans({ offers }: { offers: Offers }) {
  const plans = await listPlans()
  const mine = plans.filter((p) => !p.is_template && !p.archived_at)
  const templates = plans.filter((p) => p.is_template && !p.archived_at)
  const archived = plans.filter((p) => p.archived_at)
  return (
    <div className="grid gap-10">
      <YourPlans>{mine.length ? <PlanList items={mine} /> : <NoPlans>{!coachesFood(offers) ? "Make one with what your client should take. Sets you’ve saved are a head start." : offers.includes("supplements") ? "Start from one of the templates below, or make your own with food, supplements or both." : "Start from one of the templates below, or make your own."}</NoPlans>}</YourPlans>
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
          footer={p.is_template && !p.clients.length ? null : <PlanPeople clients={p.clients} />}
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
      <Extra text={[supplements.length ? `${supplements.length} supplement${supplements.length === 1 ? "" : "s"}` : "", extrasText(extras)].filter(Boolean).join(" · ")} />
    </>
  )
}

const Extra = ({ text }: { text: string }) => (text ? <p className="mt-2.5 text-xs text-muted-foreground">Plus {text.charAt(0).toLowerCase()}{text.slice(1)}</p> : null)
