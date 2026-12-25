"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Plus, Search, SearchX } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { PageBody, PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { libraryFor, matches, MOST, type OwnSupplement } from "@/lib/supplements"
import { cn } from "@/lib/utils"
import { OwnDialog } from "./own-dialog"
import { SupplementIcon } from "./supplement-icon"

/** The first step of a new plan: tick what goes in it. */
export function ChooseSupplements({ own, uses }: { own: OwnSupplement[]; uses: Record<string, number> }) {
  const router = useRouter()
  const [q, setQ] = useState("")
  const [picked, setPicked] = useState<string[]>([])
  const [adding, setAdding] = useState(false)
  const groups = libraryFor(uses, own)
    .map((g) => ({ ...g, items: g.items.filter((s) => matches(s, q)) })).filter((g) => g.items.length)

  return (
    <>
      <PageHeader crumbs={[{ label: "Nutrition", href: "/nutrition" }, { label: "Supplements", href: "/nutrition?tab=supplements" }]} title="New plan" />
      <PageBody>
        <h2 className="text-base font-semibold">What’s in it?</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Pick as many as you like. You set the doses next.</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-48 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search supplements" className="pl-8" aria-label="Search supplements" />
          </div>
          <Button size="sm" variant="outline" className="ml-auto" onClick={() => setAdding(true)}><Plus /> Add your own</Button>
        </div>
        <div className="mt-5 grid gap-6">
          {groups.map((g) => (
            <section key={g.label}>
              <h3 className="mb-2 text-xs text-muted-foreground">{g.label}</h3>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {g.items.map((s) => {
                  const on = picked.includes(s.id)
                  return (
                    <li key={s.id}>
                      <label className={cn("flex cursor-pointer items-center gap-3 rounded-xl border border-hairline p-2.5 pr-3.5 text-sm font-medium transition-colors hover:bg-muted/50", on && "border-foreground/30 bg-muted/50")}>
                        <SupplementIcon id={s.id} />
                        <span className="min-w-0 flex-1 truncate">{s.name}</span>
                        <Checkbox checked={on} disabled={!on && picked.length >= MOST} onCheckedChange={(v) => setPicked((p) => (v === true ? [...p, s.id] : p.filter((x) => x !== s.id)))} />
                      </label>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
          {!groups.length ? <EmptyState icon={SearchX} title="Nothing matches" size="compact" actions={<Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus /> Add your own</Button>} /> : null}
        </div>
        {picked.length ? (
          <div className="sticky bottom-20 z-20 mx-auto mt-6 flex w-fit items-center gap-2 rounded-xl border border-hairline bg-popover py-2 pr-2 pl-4 text-sm shadow-lg md:bottom-5">
            <span className="mr-2 font-medium tabular-nums">{picked.length} picked</span>
            <Button size="sm" variant="ghost" onClick={() => setPicked([])}>Clear</Button>
            <Button size="sm" onClick={() => { router.push(`/nutrition/supplements/new?add=${picked.join(",")}`); setPicked([]); setQ("") }}>Set doses</Button>
          </div>
        ) : null}
        {adding ? <OwnDialog onClose={() => setAdding(false)} /> : null}
      </PageBody>
    </>
  )
}
