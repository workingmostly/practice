import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PageBody, PageHeader, TitleSkeleton } from "@/components/page-header"
import { StackEditor } from "@/components/supplements/stack-editor"
import { Skeleton } from "@/components/ui/skeleton"
import { listStackClients, listSupplements } from "@/lib/data/supplements"

export const metadata: Metadata = { title: "Supplement plan" }

export default function Page({ params }: PageProps<"/nutrition/supplements/[id]">) {
  return (
    <Suspense fallback={<><PageHeader title={<TitleSkeleton />} /><PageBody><Skeleton className="h-96 max-w-2xl rounded-xl" /></PageBody></>}>
      <Stack params={params} />
    </Suspense>
  )
}

async function Stack({ params }: Pick<PageProps<"/nutrition/supplements/[id]">, "params">) {
  const { id } = await params
  const [{ stacks, own, uses }, clients] = await Promise.all([listSupplements(), listStackClients()])
  const stack = stacks.find((s) => s.id === id)
  if (!stack) notFound()
  return <StackEditor key={id} stack={stack} own={own} uses={uses} clients={clients} />
}
