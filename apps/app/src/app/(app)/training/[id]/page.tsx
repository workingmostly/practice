import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PageBody, PageHeader, TitleSkeleton } from "@/components/page-header"
import { ProgramBuilder } from "@/components/programs/program-builder"
import { Skeleton } from "@/components/ui/skeleton"
import { getProgram } from "@/lib/data/programs"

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
  const data = await getProgram(id)
  if (!data) notFound()
  return (
    <>
      <PageHeader crumbs={CRUMBS} title={data.program.name} />
      <PageBody>
        <ProgramBuilder key={data.program.updated_at} program={data.program} days={data.days} onProgram={data.onProgram} clients={data.clients} />
      </PageBody>
    </>
  )
}
