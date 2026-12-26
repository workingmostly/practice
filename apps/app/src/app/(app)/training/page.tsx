import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { Play, Plus } from "lucide-react"
import { AppsCallout } from "@/components/apps/apps-callout"
import { PageHeader } from "@/components/page-header"
import { NewProgram } from "@/components/programs/new-program"
import { TemplateGallery } from "@/components/training/template-gallery"
import { ArchivedPlans, NoPlans, PlanCard, PlanGrid, PlanPeople, YourPlans } from "@/components/plans/plan-cards"
import { PlanShares, daysText } from "@/components/training/plan-shares"
import { templateBalances } from "@/lib/data/balance"
import { getOffers } from "@/lib/nav-meta"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { listProgramTemplates, listPrograms } from "@/lib/data/programs"

export const metadata: Metadata = { title: "Training" }

/**
 * Training: the coach's plans, their own templates, and Practice's ready-made ones. A plan's days can be workouts, runs, rides
 * and swims, or some of each.
 */
export default function Page() {
  return (
    <>
      <PageHeader title="Training" actions={<Suspense fallback={<Button size="sm" disabled><Plus /> New plan</Button>}><NewProgramButton /></Suspense>} />
      <div className="grid gap-10 px-4 py-5 sm:px-6 sm:py-6">
        <Suspense fallback={null}><Callout /></Suspense>
        <Suspense fallback={<GridSkeleton />}><Programs /></Suspense>
        <Suspense fallback={<GridSkeleton />}><Ready /></Suspense>
      </div>
    </>
  )
}

async function NewProgramButton() {
  return <NewProgram templates={await listProgramTemplates()} />
}

const Callout = async () => <AppsCallout area="training" offers={await getOffers()} />
const Ready = async () => <TemplateGallery balances={templateBalances()} offers={await getOffers()} />

type Program = Awaited<ReturnType<typeof listPrograms>>[number]

async function Programs() {
  const programs = await listPrograms()
  const mine = programs.filter((p) => !p.isTemplate && !p.archived)
  const templates = programs.filter((p) => p.isTemplate && !p.archived)
  const archived = programs.filter((p) => p.archived)

  return (
    <div className="grid gap-10">
      <YourPlans>{mine.length ? <ProgramGrid items={mine} /> : <NoPlans>Start from one of the templates below, or build your own from a blank plan.</NoPlans>}</YourPlans>
      {templates.length ? <YourPlans title="Your templates"><ProgramGrid items={templates} /></YourPlans> : null}
      {archived.length ? <ArchivedPlans count={archived.length}><ProgramGrid items={archived} /></ArchivedPlans> : null}
    </div>
  )
}

function ProgramGrid({ items }: { items: Program[] }) {
  return (
    <PlanGrid>
      {items.map((p) => (
        <PlanCard
          key={p.id} name={p.name} href={`/training/${p.id}`} template={p.isTemplate}
          footer={p.isTemplate && !p.clients.length ? "Start new plans from it" : <PlanPeople clients={p.clients} />}
          action={p.days ? <Button asChild size="sm" variant="outline"><Link href={`/training/${p.id}/play`}><Play className="size-3" /> Play</Link></Button> : null}
        >
          {p.days ? <PlanShares balance={p.balance} sessions={p.sessions} label={daysText(p.days, p.sessions)} /> : <p className="text-sm text-muted-foreground">Nothing in it yet</p>}
        </PlanCard>
      ))}
    </PlanGrid>
  )
}

function GridSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
      {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
    </div>
  )
}
