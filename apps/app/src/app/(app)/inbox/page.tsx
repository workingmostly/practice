import type { Metadata } from "next"
import { Inbox } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"

export const metadata: Metadata = { title: "Inbox" }

export default function Page() {
  return (
    <>
      <PageHeader title="Inbox" />
      <EmptyState icon={Inbox} title="Coming together">
        This section is being built.
      </EmptyState>
    </>
  )
}
