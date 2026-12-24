import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { PageBody, PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getScope } from "@/lib/dal"

export const metadata: Metadata = { title: "Inbox sources" }

export default function Page() {
  return (
    <>
      <PageHeader crumbs={[{ label: "Inbox", href: "/inbox" }]} title="Sources" />
      <PageBody className="max-w-2xl">
        <h2 className="text-lg font-semibold">Where your Inbox collects from</h2>
        <Suspense fallback={<Skeleton className="mt-6 h-72 rounded-xl" />}>
          <Sources />
        </Suspense>
      </PageBody>
    </>
  )
}

async function Sources() {
  const { supabase, wsId, workspace } = await getScope()
  const { data: form } = await supabase.from("intake_forms").select("published").eq("workspace_id", wsId).maybeSingle()
  const rows = [
    {
      name: "Your enquiry form",
      status: workspace.profile_published && form?.published ? "On" : "Off",
      detail: workspace.profile_published ? "The form on your public profile." : "Publish your profile to switch it on.",
      action: <Button size="sm" variant="outline" asChild><Link href="/profile?tab=form">Edit form</Link></Button>,
    },
    // Not built yet, so there's nothing to connect.
    { name: "Gmail", status: "Coming soon", detail: "Messages from your clients' email addresses.", action: null },
    { name: "Google Forms", status: "Coming soon", detail: "Responses to forms you choose.", action: null },
    { name: "Typeform", status: "Coming soon", detail: "Responses to your Typeforms.", action: null },
  ]
  return (
    <ul className="mt-6 divide-y divide-hairline rounded-xl border border-hairline">
      {rows.map((r) => (
        <li key={r.name} className="flex items-center gap-4 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 font-medium">{r.name}<span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">{r.status}</span></div>
            <div className="text-sm text-muted-foreground">{r.detail}</div>
          </div>
          {r.action}
        </li>
      ))}
    </ul>
  )
}
