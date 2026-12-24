import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PageBody, PageHeader, TitleSkeleton } from "@/components/page-header"
import { ProgramEditor } from "@/components/training/program-editor"
import { toPlanDays } from "@/lib/exercises/convert"
import { EXERCISES } from "@/lib/exercises/library"
import { Skeleton } from "@/components/ui/skeleton"
import { getWorkspace } from "@/lib/dal"
import { getProgram } from "@/lib/data/programs"
import { usesStrong } from "@/lib/strong"

export const metadata: Metadata = { title: "Training plan" }

const CRUMBS = [{ label: "Training", href: "/training" }]

export default function Page({ params }: PageProps<"/training/[id]">) {
  return (
    <Suspense fallback={<><PageHeader crumbs={CRUMBS} title={<TitleSkeleton />} /><PageBody><Skeleton className="h-96 rounded-xl" /></PageBody></>}>
      <Builder params={params} />
    </Suspense>
  )
}

async function Builder({ params }: { params: PageProps<"/training/[id]">["params"] }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const [data, workspace] = await Promise.all([getProgram(id), getWorkspace()])
  if (!data) notFound()
  const { days, customs } = toPlanDays(data.days, EXERCISES)
  return (
    <>
      <PageHeader crumbs={CRUMBS} title={data.program.name} />
      <PageBody>
        <ProgramEditor key={data.program.updated_at} program={data.program} days={days} customs={customs} onProgram={data.onProgram} clients={data.clients} strong={usesStrong(workspace.apps)} />
      </PageBody>
    </>
  )
}
