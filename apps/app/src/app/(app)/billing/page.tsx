import type { Metadata } from "next"
import { CreditCard } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"

export const metadata: Metadata = { title: "Billing" }

export default function Page() {
  return (
    <>
      <PageHeader title="Billing" />
      <EmptyState icon={CreditCard} title="Coming together">
        This section is being built.
      </EmptyState>
    </>
  )
}
