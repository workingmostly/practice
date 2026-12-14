import type { Metadata } from "next"
import { ClipboardCheck } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"

export const metadata: Metadata = { title: "Check-ins" }

export default function Page() {
  return (
    <>
      <PageHeader title="Check-ins" />
      <EmptyState icon={ClipboardCheck} title="Coming together">
        This section is being built.
      </EmptyState>
    </>
  )
}
