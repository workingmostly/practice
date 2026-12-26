import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PageBody, PageHeader, TitleSkeleton } from "@/components/page-header"
import { ClientSupplementsEditor } from "@/components/supplements/client-supplements-editor"
import { getClientSupplements, listSupplements } from "@/lib/data/supplements"
import { ClientSupplementsSkeleton } from "@/components/skeletons/clients"

export const metadata: Metadata = { title: "Supplements" }

/** Choosing what one client takes. A page, so that picking from the library is the only thing that opens over it. */
export default function Page({ params, searchParams }: PageProps<"/clients/[id]/supplements">) {
  return (
    <Suspense fallback={<><PageHeader title={<TitleSkeleton />} /><PageBody><ClientSupplementsSkeleton /></PageBody></>}>
      <Edit params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function Edit({ params, searchParams }: PageProps<"/clients/[id]/supplements">) {
  const [{ id }, { from }] = await Promise.all([params, searchParams])
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const [client, options] = await Promise.all([getClientSupplements(id), listSupplements()])
  if (!client) notFound()
  // Back to where they were: the client's own page, or the panel over the clients table.
  const back = from === "page" ? `/clients/${id}?tab=nutrition` : `/clients?client=${id}&tab=nutrition`
  return <ClientSupplementsEditor key={JSON.stringify([id, client.items, client.notes])} client={client} options={options} back={back} />
}
