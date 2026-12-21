import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { Play, Plus } from "lucide-react"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { PageHeader } from "@/components/page-header"
import { WithoutPlan } from "@/components/programs/library-extras"
import { NewProgram } from "@/components/programs/new-program"
import { TemplateGallery } from "@/components/training/template-gallery"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { listProgramTemplates, listPrograms } from "@/lib/data/programs"

export const metadata: Metadata = { title: "Training" }

/**
 * Training: the coach's programs, their own templates, and Practice's ready-made templates to start from.
 * A program is a set of training days given to any number of clients; each day can be played in the gym.
 */
export default function Page() {
  return (
    <>
      <PageHeader
        title="Training"
        actions={
          <Suspense fallback={<Button size="sm" disabled><Plus /> New program</Button>}>
            <NewProgramButton />
          </Suspense>
        }
      />
      <div className="grid gap-12 px-4 py-5 sm:px-6 sm:py-6">
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
          <Suspense fallback={<GridSkeleton />}>
            <Programs />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-40 rounded-xl" />}>
            <WithoutPlan kind="training" />
          </Suspense>
        </div>
        <TemplateGallery />
      </div>
    </>
  )
}

async function NewProgramButton() {
  return <NewProgram templates={await listProgramTemplates()} />
}

type Program = Awaited<ReturnType<typeof listPrograms>>[number]

async function Programs() {
  const programs = await listPrograms()
  const mine = programs.filter((p) => !p.isTemplate && !p.archived)
  const templates = programs.filter((p) => p.isTemplate && !p.archived)
  const archived = programs.filter((p) => p.archived)

  return (
    <div className="grid gap-10">
      <section>
        <h2 className="mb-3 text-base font-semibold">Your programs</h2>
        {mine.length ? (
          <ProgramGrid items={mine} />
        ) : (
          <div className="rounded-xl border border-dashed border-input px-5 py-8 text-center">
            <p className="font-medium">No programs yet</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              Start from one of Practice&rsquo;s templates below, or build your own from a blank program.
            </p>
          </div>
        )}
      </section>
      {templates.length ? (
        <section>
          <h2 className="mb-3 text-base font-semibold">Your templates</h2>
          <ProgramGrid items={templates} />
        </section>
      ) : null}
      {archived.length ? (
        <details className="group">
          <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">
            Archived ({archived.length})
          </summary>
          <div className="mt-3"><ProgramGrid items={archived} /></div>
        </details>
      ) : null}
    </div>
  )
}

function ProgramGrid({ items }: { items: Program[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
      {items.map((p) => (
        <li key={p.id} className="relative flex flex-col rounded-xl border border-hairline p-4 transition-shadow hover:shadow-card">
          <Link href={`/training/${p.id}`} className="font-medium after:absolute after:inset-0">{p.name}</Link>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {p.dayNames.length ? p.dayNames.join(" · ") : "No days yet"}
          </p>
          <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            {p.clients.length ? (
              <>
                <span className="flex -space-x-1.5">
                  {p.clients.slice(0, 4).map((c) => <ClientAvatar key={c.id} name={c.name} src={c.avatar_url} className="size-6 text-[10px] ring-2 ring-background" />)}
                </span>
                {p.clients.length} client{p.clients.length === 1 ? "" : "s"}
              </>
            ) : p.isTemplate ? "Template" : "No clients yet"}
            {p.days ? (
              <Button asChild size="sm" variant="outline" className="relative z-10 ml-auto h-7 gap-1 px-2 text-xs">
                <Link href={`/training/${p.id}/play`}><Play className="size-3" /> Play</Link>
              </Button>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  )
}

function GridSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
      {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
    </div>
  )
}
