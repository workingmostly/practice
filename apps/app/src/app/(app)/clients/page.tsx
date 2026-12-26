import { Suspense } from "react"
import type { Metadata } from "next"
import { Plus, Users } from "lucide-react"
import { AddClient } from "@/components/clients/add-client"
import { ClientPanel, OpeningPanel } from "@/components/clients/client-panel"
import { ClientsTable } from "@/components/clients/clients-table"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getClientDetail, listAssignables, listClients } from "@/lib/data/clients"
import { getPlan } from "@/lib/data/plan"
import { PlanNotice, PlanUsage } from "@/components/plan/plan-strip"
import { getWorkspace } from "@/lib/dal"
import { toOffers } from "@/lib/offers"

export const metadata: Metadata = { title: "Clients" }

export default function Page({ searchParams }: PageProps<"/clients">) {
  return (
    <>
      {/* The profile panel covers the right of the page, title row included, so it comes first: its
          zero-height anchor then starts at the very top. The opening panel shows the clicked client
          straight away, from the row, until their full profile arrives. */}
      <OpeningPanel />
      <Suspense fallback={null}>
        <Panel searchParams={searchParams} />
      </Suspense>
      <PageHeader
        title="Clients"
        actions={
          <>
            <Suspense fallback={null}><Usage /></Suspense>
            <Suspense fallback={<Button size="sm" disabled><Plus /> Add client</Button>}>
              <AddClientButton />
            </Suspense>
          </>
        }
      />
      <Suspense fallback={null}>
        <Notice />
      </Suspense>
      <Suspense fallback={<ListSkeleton />}>
        <ClientsList />
      </Suspense>
    </>
  )
}

async function AddClientButton() {
  const [{ programs, plans }, workspace, plan] = await Promise.all([listAssignables(), getWorkspace(), getPlan()])
  return <AddClient plan={plan} programs={programs} plans={plans} offers={toOffers(workspace.coaches)} />
}

async function Usage() {
  return <PlanUsage plan={await getPlan()} />
}

async function Notice() {
  return <PlanNotice plan={await getPlan()} />
}

async function ClientsList() {
  const [rows, workspace] = await Promise.all([listClients(), getWorkspace()])
  if (!rows) return <EmptyState icon={Users} title="Your clients didn’t load">They’re safe. Refresh the page to try again.</EmptyState>
  if (!rows.length) {
    return (
      <EmptyState icon={Users} title="Add your first client">
        Add clients one at a time, or import a CSV exported from a spreadsheet or your old coaching app.
        Each client gets a profile with their training and nutrition plans, check-ins and payments.
      </EmptyState>
    )
  }
  return <ClientsTable rows={rows} offers={toOffers(workspace.coaches)} />
}

async function Panel({ searchParams }: { searchParams: PageProps<"/clients">["searchParams"] }) {
  const id = (await searchParams).client
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) return null
  const detail = await getClientDetail(id)
  if (!detail) return null
  return <ClientPanel key={id} detail={detail} />
}

function ListSkeleton() {
  return (
    <div className="grid gap-2 px-4 py-4 sm:px-6">
      <Skeleton className="mb-2 h-9 w-72" />
      {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12" />)}
    </div>
  )
}
