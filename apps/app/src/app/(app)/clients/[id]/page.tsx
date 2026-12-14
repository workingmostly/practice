import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ClientProfile } from "@/components/clients/client-panel"
import { PageHeader, TitleSkeleton } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { getClientDetail } from "@/lib/data/clients"

export const metadata: Metadata = { title: "Client" }

/** A client's profile on its own page, opened from the panel on the clients table. */
export default function Page({ params }: PageProps<"/clients/[id]">) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <Profile params={params} />
    </Suspense>
  )
}

async function Profile({ params }: { params: PageProps<"/clients/[id]">["params"] }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const detail = await getClientDetail(id)
  if (!detail) notFound()
  return (
    <>
      <PageHeader crumbs={[{ label: "Clients", href: "/clients" }]} title={detail.client.name} />
      <ClientProfile detail={detail} page />
    </>
  )
}

function ProfileSkeleton() {
  return (
    <>
      <PageHeader crumbs={[{ label: "Clients", href: "/clients" }]} title={<TitleSkeleton />} />
      <div className="grid gap-3 px-4 py-5 sm:px-6">
        <Skeleton className="size-12 rounded-full" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </>
  )
}
