import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { Dumbbell, Plus } from "lucide-react"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { ProgramsTabs } from "@/components/programs/programs-tabs"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { SPLITS, labelOf } from "@/lib/clients"
import { listPrograms } from "@/lib/data/programs"

export const metadata: Metadata = { title: "Programs" }

export default function Page() {
  return (
    <>
      <PageHeader
        title="Programs"
        actions={<Button size="sm" asChild><Link href="/programs/new"><Plus /> New program</Link></Button>}
      >
        <ProgramsTabs />
      </PageHeader>
      <Suspense fallback={<GridSkeleton />}>
        <Programs />
      </Suspense>
    </>
  )
}

async function Programs() {
  const programs = await listPrograms()
  if (!programs.length) {
    return (
      <EmptyState
        icon={Dumbbell}
        title="Build your first program"
        actions={<Button asChild><Link href="/programs/new"><Plus /> New program</Link></Button>}
      >
        Lay out training days and exercises with sets, reps, load and rest, then assign the program to clients.
        Save programs you reuse as templates.
      </EmptyState>
    )
  }
  const groups = [
    { label: "Programs", items: programs.filter((p) => !p.isTemplate && !p.archived) },
    { label: "Templates", items: programs.filter((p) => p.isTemplate && !p.archived) },
    { label: "Archived", items: programs.filter((p) => p.archived) },
  ].filter((g) => g.items.length)

  return (
    <div className="grid gap-8 px-4 py-5 sm:px-6">
      {groups.map((g) => (
        <section key={g.label}>
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">{g.label}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {g.items.map((p) => (
              <li key={p.id}>
                <Link href={`/programs/${p.id}`} className="block h-full rounded-xl border border-hairline p-4 transition-shadow hover:shadow-card">
                  <div className="font-medium">{p.name}</div>
                  <div className="mt-0.5 text-sm text-muted-foreground">
                    {[labelOf(SPLITS, p.split), `${p.days} day${p.days === 1 ? "" : "s"}`, p.weeks ? `${p.weeks} weeks` : null].filter(Boolean).join(" · ")}
                  </div>
                  <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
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

function GridSkeleton() {
  return (
    <div className="grid gap-3 px-4 py-5 sm:grid-cols-2 sm:px-6 xl:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
    </div>
  )
}
