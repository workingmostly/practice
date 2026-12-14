import type { Metadata } from "next"
import { CalendarDays } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"

export const metadata: Metadata = { title: "Calendar" }

export default function Page() {
  return (
    <>
      <PageHeader title="Calendar" />
      <EmptyState icon={CalendarDays} title="Coming together">
        This section is being built.
      </EmptyState>
    </>
  )
}
