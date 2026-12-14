import { Suspense } from "react"
import type { Metadata } from "next"
import { PageBody, PageHeader } from "@/components/page-header"
import { NewProgramForm } from "@/components/programs/new-program-form"
import { Skeleton } from "@/components/ui/skeleton"
import { listProgramTemplates } from "@/lib/data/programs"

export const metadata: Metadata = { title: "New program" }

export default function Page() {
  return (
    <>
      <PageHeader crumbs={[{ label: "Programs", href: "/programs" }]} title="New program" />
      <PageBody className="max-w-xl">
        <Suspense fallback={<Skeleton className="h-80 rounded-xl" />}>
          <Form />
        </Suspense>
      </PageBody>
    </>
  )
}

async function Form() {
  return <NewProgramForm templates={await listProgramTemplates()} />
}
