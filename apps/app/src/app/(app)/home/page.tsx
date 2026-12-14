import type { Metadata } from "next"
import { House } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"

export const metadata: Metadata = { title: "Home" }

export default function Page() {
  return (
    <>
      <PageHeader title="Home" />
      <EmptyState icon={House} title="Coming together">
        This section is being built.
      </EmptyState>
    </>
  )
}
