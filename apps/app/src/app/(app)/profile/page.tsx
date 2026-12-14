import type { Metadata } from "next"
import { IdCard } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"

export const metadata: Metadata = { title: "Profile" }

export default function Page() {
  return (
    <>
      <PageHeader title="Profile" />
      <EmptyState icon={IdCard} title="Coming together">
        This section is being built.
      </EmptyState>
    </>
  )
}
