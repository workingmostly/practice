import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageBody, PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getScope } from "@/lib/dal"

export const metadata: Metadata = { title: "Inbox sources" }

export default function Page() {
  return (
    <>
      <PageHeader title={<Link href="/inbox" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" /> Inbox</Link>} />
      <PageBody className="max-w-2xl">
        <h1 className="text-lg font-semibold">Where your Inbox collects from</h1>
        <p className="mt-1 text-sm text-muted-foreground">Each source is off until you turn it on.</p>
        <Suspense fallback={<Skeleton className="mt-6 h-72 rounded-xl" />}>
          <Sources />
        </Suspense>
      </PageBody>
    </>
  )
}

async function Sources() {
  const { supabase, wsId, workspace } = await getScope()
  const [{ data: form }, { data: integrations }] = await Promise.all([
    supabase.from("intake_forms").select("published").eq("workspace_id", wsId).maybeSingle(),
    supabase.from("integrations").select("provider, status, settings").eq("workspace_id", wsId),
  ])
  const google = integrations?.find((i) => i.provider === "google" && i.status === "connected")
  const typeform = integrations?.find((i) => i.provider === "typeform" && i.status === "connected")
  const rows = [
    {
      name: "Your enquiry form",
      status: workspace.profile_published && form?.published ? "On" : "Off",
      detail: workspace.profile_published ? "The form on your public profile." : "Publish your profile to switch it on.",
      action: <Button size="sm" variant="outline" asChild><Link href="/profile?tab=form">Edit form</Link></Button>,
    },
    {
      name: "Gmail",
      status: google ? "Available" : "Not connected",
      detail: "Messages from your clients' email addresses, read-only.",
      action: <Button size="sm" variant="outline" asChild><Link href="/settings#connections">{google ? "Settings" : "Connect Google"}</Link></Button>,
    },
    {
      name: "Google Forms",
      status: google ? "Available" : "Not connected",
      detail: "Responses to forms you choose.",
      action: <Button size="sm" variant="outline" asChild><Link href="/settings#connections">{google ? "Settings" : "Connect Google"}</Link></Button>,
    },
    {
      name: "Typeform",
      status: typeform ? "On" : "Not connected",
      detail: "Responses arrive as soon as someone submits.",
      action: <Button size="sm" variant="outline" asChild><Link href="/settings#connections">{typeform ? "Settings" : "Connect"}</Link></Button>,
    },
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
