import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { PageBody, PageHeader } from "@/components/page-header"
import { PlanClients } from "@/components/programs/plan-clients"
import { PlanForm } from "@/components/programs/plan-form"
import { Skeleton } from "@/components/ui/skeleton"
import { getPlan } from "@/lib/data/programs"
import { updatePlan } from "../../actions"

export const metadata: Metadata = { title: "Nutrition plan" }

export default function Page({ params }: PageProps<"/programs/nutrition/[id]">) {
  return (
    <>
      <PageHeader
        title={<Link href="/programs/nutrition" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" /> Nutrition plans</Link>}
      />
      <PageBody>
        <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
          <Plan params={params} />
        </Suspense>
      </PageBody>
    </>
  )
}

async function Plan({ params }: { params: PageProps<"/programs/nutrition/[id]">["params"] }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const data = await getPlan(id)
  if (!data) notFound()
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="max-w-2xl">
        <PlanForm key={data.plan.updated_at} action={updatePlan.bind(null, id)} plan={data.plan} submitLabel="Save" />
      </div>
      <aside>
        <PlanClients planId={id} onPlan={data.onPlan} clients={data.clients} />
      </aside>
    </div>
  )
}
