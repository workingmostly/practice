import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ExternalLink, Plus, Salad } from "lucide-react"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { EmptyState } from "@/components/empty-state"
import { AppsCallout } from "@/components/apps/apps-callout"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { SupplementLibrary } from "@/components/supplements/supplement-library"
import { listPlans } from "@/lib/data/programs"
import { listSupplements } from "@/lib/data/supplements"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Nutrition" }

const TABS = [{ v: "plans", l: "Plans", href: "/nutrition" }, { v: "supplements", l: "Supplements", href: "/nutrition?tab=supplements" }] as const

export default function Page({ searchParams }: PageProps<"/nutrition">) {
  return (
    <Suspense fallback={<><PageHeader title="Nutrition" /><Loading /></>}>
      <Nutrition searchParams={searchParams} />
    </Suspense>
  )
}

async function Nutrition({ searchParams }: Pick<PageProps<"/nutrition">, "searchParams">) {
  const supplements = (await searchParams).tab === "supplements"
  return (
    <>
      <PageHeader
        title="Nutrition"
        actions={supplements
          ? <Button size="sm" asChild><Link href="/nutrition/supplements/new"><Plus /> New stack</Link></Button>
          : <Button size="sm" asChild><Link href="/nutrition/new"><Plus /> New nutrition plan</Link></Button>}
      >
        <nav className="flex gap-5 px-4 sm:px-6">
          {TABS.map((t) => {
            const on = (t.v === "supplements") === supplements
            return <Link key={t.v} href={t.href} aria-current={on ? "page" : undefined} className={cn("-mb-px border-b-2 py-2.5 text-sm font-medium", on ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>{t.l}</Link>
          })}
        </nav>
      </PageHeader>
      {supplements ? <Suspense key="supplements" fallback={<Loading />}><Supplements /></Suspense> : (
        <div className="grid gap-8 px-4 py-5 sm:px-6 sm:py-6">
          <AppsCallout kind="nutrition" />
          <Suspense key="plans" fallback={<Rows />}><Plans /></Suspense>
        </div>
      )}
    </>
  )
}

const Rows = () => <div className="grid gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div>
const Loading = () => <div className="px-4 py-5 sm:px-6 sm:py-6"><Rows /></div>

async function Supplements() {
  return <SupplementLibrary {...await listSupplements()} />
}

async function Plans() {
  const plans = await listPlans()
  if (!plans.length) {
    return (
      <EmptyState icon={Salad} title="Create a nutrition plan" actions={<Button asChild><Link href="/nutrition/new"><Plus /> New nutrition plan</Link></Button>}>
        Set calorie and macro targets, link to a fuller plan in Notion or Google Docs, and assign it to clients.
      </EmptyState>
    )
  }
  const groups = [
    { label: "Nutrition plans", items: plans.filter((p) => !p.is_template && !p.archived_at) },
    { label: "Templates", items: plans.filter((p) => p.is_template && !p.archived_at) },
    { label: "Archived", items: plans.filter((p) => p.archived_at) },
  ].filter((g) => g.items.length)

  return (
    <div className="grid gap-8">
      {groups.map((g) => (
        <section key={g.label}>
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">{g.label}</h2>
          <ul className="divide-y divide-hairline rounded-xl border border-hairline">
            {g.items.map((p) => (
              <li key={p.id}>
                <Link href={`/nutrition/${p.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3 first:rounded-t-xl last:rounded-b-xl hover:bg-muted/50">
                  <div className="min-w-48 flex-1">
                    <div className="font-medium">
                      {p.name}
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
        </section>
      ))}
    </div>
  )
}
