"use client"

import { useState } from "react"
import Link from "next/link"
import { Plus, Search, SearchX, UserPlus } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { NoPlans, PlanCard, PlanGrid, TemplateCard, TemplateHeader, Templates, YourPlans } from "@/components/plans/plan-cards"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import type { Stack } from "@/lib/data/supplements"
import { fromTemplate, libraryFor, matches, PLAN_TEMPLATES, type OwnSupplement } from "@/lib/supplements"
import { AssignPlan } from "./assign-plan"
import { OwnDialog } from "./own-dialog"
import { SupplementIcon } from "./supplement-icon"
import { SupplementRows } from "./supplement-rows"
import { SupplementInfoDialog } from "./supplement-info"

type Person = { id: string; name: string }

/** Nutrition's Supplements tab: the coach's plans, ours to start from, and a library to read up in. */
export function SupplementDirectory({ stacks, own, clients }: { stacks: Stack[]; own: OwnSupplement[]; clients: Person[] }) {
  const [assigning, setAssigning] = useState<Stack | null>(null)
  return (
    <div className="grid gap-10 px-4 py-5 sm:px-6 sm:py-6">
      <YourPlans>
        {stacks.length ? (
          <PlanGrid>
            {stacks.map((s) => (
              <PlanCard
                key={s.id} name={s.name} href={`/nutrition/supplements/${s.id}`} footer={count(s.items.length)}
                action={<Button size="sm" variant="outline" aria-label={`Assign ${s.name}`} onClick={() => setAssigning(s)}><UserPlus className="size-3" /> Assign</Button>}
              ><Inside items={s.items} /></PlanCard>
            ))}
          </PlanGrid>
        ) : <NoPlans>Start from one of the templates below, or pick your own from the library.</NoPlans>}
      </YourPlans>
      <SupplementTemplates />
      <Library own={own} />
      {assigning ? <AssignPlan plan={assigning} clients={clients} onClose={() => setAssigning(null)} /> : null}
    </div>
  )
}

const count = (n: number) => `${n} supplement${n === 1 ? "" : "s"}`

function SupplementTemplates() {
  const [open, setOpen] = useState<(typeof PLAN_TEMPLATES)[number] | null>(null)
  const about = (t: (typeof PLAN_TEMPLATES)[number]) => ({ name: t.name, meta: count(t.items.length), summary: t.summary })
  return (
    <Templates>
      {PLAN_TEMPLATES.map((t) => <TemplateCard key={t.key} {...about(t)} onOpen={() => setOpen(t)}><Inside items={fromTemplate(t.key)!.items} /></TemplateCard>)}
      <Dialog open={open !== null} onOpenChange={(v) => { if (!v) setOpen(null) }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          {open ? (
            <>
              <TemplateHeader {...about(open)} />
              <div className="rounded-xl border border-hairline"><SupplementRows items={fromTemplate(open.key)!.items} /></div>
              <p className="text-sm text-muted-foreground">You set the doses next.</p>
              <DialogFooter><Button asChild><Link href={`/nutrition/supplements/new?template=${open.key}`} onClick={() => setOpen(null)}>Use this template</Link></Button></DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </Templates>
  )
}

/** What's in a plan at a glance: the first few, overlapping, then their names. */
function Inside({ items }: { items: { id: string; name: string }[] }) {
  return (
    <div className="grid gap-2">
      <span className="flex -space-x-2">{items.slice(0, 6).map((i) => <SupplementIcon key={i.id} id={i.id} className="size-9 shadow-[0_0_0_2px_var(--background)]" />)}</span>
      <p className="truncate text-[11px] text-muted-foreground">{items.map((i) => i.name).join(", ")}</p>
    </div>
  )
}

function Library({ own }: { own: OwnSupplement[] }) {
  const [q, setQ] = useState("")
  const [open, setOpen] = useState<{ id: string; name: string; group: string } | null>(null)
  const [editing, setEditing] = useState<OwnSupplement | "new" | null>(null)
  const groups = libraryFor(null, own).map((g) => ({ ...g, items: g.items.filter((s) => matches(s, q)) })).filter((g) => g.items.length)
  return (
    <section>
      <h2 className="text-base font-semibold">Library</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">Choose one to see what it is and what it’s used for.</p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search supplements" className="pl-8" aria-label="Search supplements" />
        </div>
        <Button variant="outline" onClick={() => setEditing("new")}><Plus /> Add your own</Button>
      </div>
      <div className="mt-5 grid gap-6">
        {groups.map((g) => (
          <div key={g.label}>
            <h3 className="mb-2 text-xs text-muted-foreground">{g.label}</h3>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {g.items.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => setOpen({ id: s.id, name: s.name, group: g.label })} className="flex w-full items-center gap-3 rounded-xl border border-hairline p-2.5 text-left text-sm font-medium outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50">
                    <SupplementIcon id={s.id} /><span className="min-w-0 flex-1 truncate">{s.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {!groups.length ? <EmptyState icon={SearchX} title="Nothing matches" size="compact" actions={<Button size="sm" variant="outline" onClick={() => setEditing("new")}><Plus /> Add your own</Button>} /> : null}
      </div>
      {open ? <SupplementInfoDialog {...open} own={own.find((o) => o.id === open.id)} onClose={() => setOpen(null)} onEdit={() => { setEditing(own.find((o) => o.id === open.id) ?? null); setOpen(null) }} /> : null}
      {editing ? <OwnDialog own={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} /> : null}
    </section>
  )
}
