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
import { SupplementDirectory } from "@/components/supplements/supplement-directory"
import { listPlans } from "@/lib/data/programs"
import { listStackClients, listSupplements } from "@/lib/data/supplements"
import { getOffers } from "@/lib/nav-meta"
import { extrasText, toExtras } from "@/lib/plan-extras"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Nutrition" }

/** Named after what they cover. Everything in both is a plan, so "plans" would say nothing. */
const TABS = [{ v: "food", l: "Food", href: "/nutrition" }, { v: "supplements", l: "Supplements", href: "/nutrition?tab=supplements" }] as const

export default function Page({ searchParams }: PageProps<"/nutrition">) {
  return (
    <Suspense fallback={<><PageHeader title="Nutrition" /><Loading /></>}>
      <Nutrition searchParams={searchParams} />
    </Suspense>
  )
}

async function Nutrition({ searchParams }: Pick<PageProps<"/nutrition">, "searchParams">) {
  const supplements = (await searchParams).tab === "supplements"
  return (
    <>
      <PageHeader
        title="Nutrition"
        actions={supplements
          ? <Button size="sm" asChild><Link href="/nutrition/supplements/new"><Plus /> New plan</Link></Button>
          : <Button size="sm" asChild><Link href="/nutrition/new"><Plus /> New plan</Link></Button>}
      >
        <nav className="flex gap-5 px-4 sm:px-6">
          {TABS.map((t) => {
            const on = (t.v === "supplements") === supplements
            return <Link key={t.v} href={t.href} aria-current={on ? "page" : undefined} className={cn("-mb-px border-b-2 py-2.5 text-sm font-medium", on ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>{t.l}</Link>
          })}
        </nav>
      </PageHeader>
      {supplements ? <Suspense key="supplements" fallback={<Loading />}><Supplements /></Suspense> : (
        <div className="grid gap-10 px-4 py-5 sm:px-6 sm:py-6">
          <AppsCallout kind="nutrition" />
          <Suspense key="food" fallback={<Cards />}><Plans /></Suspense>
          <Suspense fallback={<Cards />}><Ready /></Suspense>
        </div>
      )}
    </>
  )
}

const Cards = () => <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">{[0, 1].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
const Loading = () => <div className="px-4 py-5 sm:px-6 sm:py-6"><Cards /></div>

async function Supplements() {
  const [all, clients] = await Promise.all([listSupplements(), listStackClients()])
  return <SupplementDirectory stacks={all.stacks} own={all.own} clients={clients} />
}

/** Nutritionists see all of the templates. Anyone else sees the simple ones, and can open the rest. */
async function Ready() {
  return <NutritionTemplates showAll={(await getOffers()) === "nutrition"} />
}

type Plan = Awaited<ReturnType<typeof listPlans>>[number]

async function Plans() {
  const plans = await listPlans()
  const mine = plans.filter((p) => !p.is_template && !p.archived_at)
  const templates = plans.filter((p) => p.is_template && !p.archived_at)
  const archived = plans.filter((p) => p.archived_at)
  return (
    <div className="grid gap-10">
      <YourPlans>{mine.length ? <PlanList items={mine} /> : <NoPlans>Start from one of the templates below, or make your own with calorie and macro targets.</NoPlans>}</YourPlans>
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
          <MacroSplit unit="g" calories={p.calories} protein={p.protein_g} carbs={p.carbs_g} fat={p.fat_g} />
          <Extra text={extrasText(toExtras(p.extras))} />
        </PlanCard>
      ))}
    </PlanGrid>
  )
}

const Extra = ({ text }: { text: string }) => (text ? <p className="mt-2.5 text-xs text-muted-foreground">Plus {text.charAt(0).toLowerCase()}{text.slice(1)}</p> : null)
