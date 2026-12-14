import type { Metadata } from "next"
import { Users } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"

export const metadata: Metadata = { title: "Clients" }

export default function Page() {
  return (
    <>
      <PageHeader title="Clients" />
      <EmptyState icon={Users} title="Coming together">
        This section is being built.
      </EmptyState>
    </>
  )
}
