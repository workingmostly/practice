import type { Metadata } from "next"
import { Dumbbell } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"

export const metadata: Metadata = { title: "Programs" }

export default function Page() {
  return (
    <>
      <PageHeader title="Programs" />
      <EmptyState icon={Dumbbell} title="Coming together">
        This section is being built.
      </EmptyState>
    </>
  )
}
