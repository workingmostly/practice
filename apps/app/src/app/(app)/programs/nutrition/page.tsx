import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ExternalLink, Plus, Salad } from "lucide-react"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { ProgramsTabs } from "@/components/programs/programs-tabs"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { listPlans } from "@/lib/data/programs"

export const metadata: Metadata = { title: "Nutrition plans" }

export default function Page() {
  return (
    <>
      <PageHeader
        title="Programs"
        actions={<Button size="sm" asChild><Link href="/programs/nutrition/new"><Plus /> New plan</Link></Button>}
      >
        <ProgramsTabs />
      </PageHeader>
      <Suspense fallback={<div className="grid gap-2 px-6 py-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div>}>
        <Plans />
      </Suspense>
    </>
  )
}

async function Plans() {
  const plans = await listPlans()
  if (!plans.length) {
    return (
      <EmptyState icon={Salad} title="Create a nutrition plan" actions={<Button asChild><Link href="/programs/nutrition/new"><Plus /> New plan</Link></Button>}>
        Set calorie and macro targets, link to a fuller plan in Notion or Google Docs, and assign it to clients.
      </EmptyState>
    )
  }
  return (
    <div className="px-4 py-5 sm:px-6">
      <ul className="divide-y divide-hairline rounded-xl border border-hairline">
        {plans.map((p) => (
          <li key={p.id}>
            <Link href={`/programs/nutrition/${p.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3 hover:bg-muted/50">
              <div className="min-w-48 flex-1">
                <div className="font-medium">
                  {p.name}
                  {p.is_template ? <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs font-normal text-muted-foreground">Template</span> : null}
                  {p.link_url ? <ExternalLink className="ml-1.5 inline size-3 text-muted-foreground" /> : null}
                </div>
                <div className="text-sm text-muted-foreground">
                  {[p.calories ? `${p.calories} kcal` : null, p.protein_g ? `${p.protein_g}g protein` : null, p.carbs_g ? `${p.carbs_g}g carbs` : null, p.fat_g ? `${p.fat_g}g fat` : null].filter(Boolean).join(" · ") || "No targets yet"}
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                {p.clients.length ? (
                  <>
                    <span className="flex -space-x-1.5">
                      {p.clients.slice(0, 4).map((c) => <ClientAvatar key={c.id} name={c.name} src={c.avatar_url} className="size-6 text-[10px] ring-2 ring-background" />)}
                    </span>
                    {p.clients.length} client{p.clients.length === 1 ? "" : "s"}
                  </>
                ) : "No clients on it"}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
