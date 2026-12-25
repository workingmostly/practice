"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowUpRight, MoreHorizontal, Pencil, Plus, Search, SearchX, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { deleteOwn } from "@/app/(app)/nutrition/supplements/actions"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import type { Stack } from "@/lib/data/supplements"
import { GROUPS, inLibrary, matches, MOST, readMore, type OwnSupplement } from "@/lib/supplements"
import { cn } from "@/lib/utils"
import { OwnDialog } from "./own-dialog"
import { SupplementIcon } from "./supplement-icon"

type Entry = { id: string; name: string; aka?: string; link?: string | null }

/** Nutrition's Supplements tab: the coach's stacks, then everything there is to put in one. */
export function SupplementLibrary({ stacks, own }: { stacks: Stack[]; own: OwnSupplement[] }) {
  const router = useRouter()
  const [q, setQ] = useState("")
  const [picked, setPicked] = useState<string[]>([])
  const [editing, setEditing] = useState<OwnSupplement | "new" | null>(null)
  const [, start] = useTransition()
  const shownStacks = stacks.filter((s) => matches(s, q))
  const groups: { label: string; items: Entry[] }[] = [{ label: "Your own", items: own.map((o) => ({ ...o, link: o.link_url })) }, ...GROUPS]
    .map((g) => ({ ...g, items: g.items.filter((s) => matches(s, q)) })).filter((g) => g.items.length)

  return (
    <div className="px-4 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search supplements" className="pl-8" aria-label="Search supplements" />
        </div>
        <Button size="sm" variant="outline" className="ml-auto" onClick={() => setEditing("new")}><Plus /> Add your own</Button>
      </div>

      {shownStacks.length ? (
        <section className="mt-6">
          <h2 className="mb-3 text-sm font-semibold">Your stacks</h2>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {shownStacks.map((s) => (
              <li key={s.id}>
                <Link href={`/nutrition/supplements/${s.id}`} className="flex items-center gap-3 rounded-xl border border-hairline p-3 hover:bg-muted/50">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{s.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{s.items.map((i) => i.name).join(", ")}</span>
                  </span>
                  <span className="flex -space-x-2.5">{s.items.slice(0, 4).map((i) => <SupplementIcon key={i.id} id={i.id} className="size-9 shadow-[0_0_0_2px_var(--background)]" />)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-6">
        <h2 className="text-sm font-semibold">Library</h2>
        <p className="text-sm text-muted-foreground">Tick a few to put them in a stack.</p>
        <div className="mt-4 grid gap-6">
          {groups.map((g) => (
            <div key={g.label}>
              <h3 className="mb-2 text-xs text-muted-foreground">{g.label}</h3>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {g.items.map((s) => {
                  const on = picked.includes(s.id), more = readMore(s), mine = own.find((o) => o.id === s.id)
                  return (
                    <li key={s.id} className={cn("relative flex items-center gap-3 rounded-xl border border-hairline p-2.5 transition-colors hover:bg-muted/50", on && "border-foreground/30 bg-muted/50")}>
                      <SupplementIcon id={s.id} />
                      <div className="min-w-0 flex-1">
                        {/* The whole card ticks it, apart from the link and the menu. */}
                        <label htmlFor={`pick-${s.id}`} className="block cursor-pointer truncate text-sm font-medium after:absolute after:inset-0 after:rounded-xl">{s.name}</label>
                        {more ? <a href={more} target="_blank" rel="noreferrer" aria-label={`Read about ${s.name}${inLibrary(s.id) ? " on Examine" : ""}`} className="relative z-10 inline-flex items-center gap-0.5 text-xs text-muted-foreground hover:text-foreground hover:underline">{inLibrary(s.id) ? "Examine" : "Read more"} <ArrowUpRight className="size-3" /></a> : null}
                      </div>
                      {mine ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button size="icon-xs" variant="ghost" className="relative z-10" aria-label={`Options for ${s.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => setEditing(mine)}><Pencil /> Edit</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onSelect={() => {
                                if (!confirm(`Remove ${s.name} from your library? Stacks and clients that have it keep it.`)) return
                                start(async () => {
                                  const res = await deleteOwn(s.id)
                                  if (res.error) toast.error(res.error)
                                  else { setPicked((p) => p.filter((x) => x !== s.id)); toast.success("Removed") }
                                })
                              }}
                            ><Trash2 /> Remove</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                      <Checkbox id={`pick-${s.id}`} checked={on} disabled={!on && picked.length >= MOST} onCheckedChange={(v) => setPicked((p) => (v === true ? [...p, s.id] : p.filter((x) => x !== s.id)))} className="mr-1" />
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
          {!groups.length && !shownStacks.length ? (
            <EmptyState icon={SearchX} title="Nothing matches" size="compact" actions={<Button size="sm" variant="outline" onClick={() => setEditing("new")}><Plus /> Add your own</Button>} />
          ) : null}
        </div>
      </section>

      {picked.length ? (
        <div className="sticky bottom-20 z-20 mx-auto mt-6 flex w-fit items-center gap-2 rounded-xl border border-hairline bg-popover py-2 pr-2 pl-4 text-sm shadow-lg md:bottom-5">
          <span className="mr-2 font-medium tabular-nums">{picked.length} picked</span>
          <Button size="sm" variant="ghost" onClick={() => setPicked([])}>Clear</Button>
          <Button size="sm" onClick={() => router.push(`/nutrition/supplements/new?add=${picked.join(",")}`)}>Create a stack</Button>
        </div>
      ) : null}
      {editing ? <OwnDialog own={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} /> : null}
    </div>
  )
}
