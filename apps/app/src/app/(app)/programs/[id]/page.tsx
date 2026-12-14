import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { PageBody, PageHeader } from "@/components/page-header"
import { ProgramBuilder } from "@/components/programs/program-builder"
import { Skeleton } from "@/components/ui/skeleton"
import { getProgram } from "@/lib/data/programs"

export const metadata: Metadata = { title: "Program" }

export default function Page({ params }: PageProps<"/programs/[id]">) {
  return (
    <>
      <PageHeader
        title={<Link href="/programs" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" /> Programs</Link>}
      />
      <PageBody>
        <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
          <Builder params={params} />
        </Suspense>
      </PageBody>
    </>
  )
}

async function Builder({ params }: { params: PageProps<"/programs/[id]">["params"] }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const data = await getProgram(id)
  if (!data) notFound()
  return <ProgramBuilder key={data.program.updated_at} program={data.program} days={data.days} onProgram={data.onProgram} clients={data.clients} />
}
