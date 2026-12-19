import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { Dumbbell, Plus } from "lucide-react"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { ClientApps, WithoutPlan } from "@/components/programs/library-extras"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { SPLITS, labelOf } from "@/lib/clients"
import { listProgramTemplates, listPrograms } from "@/lib/data/programs"
import { NewProgram } from "@/components/programs/new-program"

export const metadata: Metadata = { title: "Training" }

export default function Page() {
  return (
    <>
      <PageHeader
        title="Training"
        actions={
          <Suspense fallback={<Button size="sm" disabled><Plus /> New training plan</Button>}>
            <NewProgramButton />
          </Suspense>
        }
      />
      <div className="grid gap-10 px-4 py-5 sm:px-6 sm:py-6">
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
          <Suspense fallback={<GridSkeleton />}>
            <Programs />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-40 rounded-xl" />}>
            <WithoutPlan kind="training" />
          </Suspense>
        </div>
        <Suspense fallback={<Skeleton className="h-48 rounded-xl" />}>
          <ClientApps kind="training" />
        </Suspense>
      </div>
    </>
  )
}

async function NewProgramButton({ size }: { size?: "sm" | "default" }) {
  return <NewProgram templates={await listProgramTemplates()} size={size} />
}

async function Programs() {
  const programs = await listPrograms()
  if (!programs.length) {
    return (
      <EmptyState
        icon={Dumbbell}
        title="Build your first training plan"
        actions={<NewProgramButton size="default" />}
      >
        Lay out training days and exercises with sets, reps, load and rest, then give the plan to clients.
        Save plans you reuse as templates.
      </EmptyState>
    )
  }
  const groups = [
    { label: "Training plans", items: programs.filter((p) => !p.isTemplate && !p.archived) },
    { label: "Templates", items: programs.filter((p) => p.isTemplate && !p.archived) },
    { label: "Archived", items: programs.filter((p) => p.archived) },
  ].filter((g) => g.items.length)

  return (
    <div className="grid gap-8">
      {groups.map((g) => (
        <section key={g.label}>
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">{g.label}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            {g.items.map((p) => (
              <li key={p.id}>
                <Link href={`/training/${p.id}`} className="block h-full rounded-xl border border-hairline p-4 transition-shadow hover:shadow-card">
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
    <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
    </div>
  )
}
