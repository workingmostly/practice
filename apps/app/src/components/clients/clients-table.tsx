"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ArrowUpDown, Search, SearchX } from "lucide-react"
import { ContactIcon } from "./contact-icon"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { AppFilter, StatusFilter } from "./app-select"
import { StatusPill } from "./status-pill"
import { NUTRITION_APPS, TRAINING_APPS, appOf, contactHref } from "@/lib/clients"
import type { ClientRow } from "@/lib/data/clients"
import { coachesNutrition, coachesTraining, type Offers } from "@/lib/offers"
import { cn } from "@/lib/utils"
import { AppIcon, ClientAvatar } from "./client-avatar"
import { getPanelState, setOpening } from "./panel-opening"
import { EmptyState } from "@/components/empty-state"

type Sort = "name" | "next" | "recent"

/**
 * Every client, with search, filters and sorting. `mini`: the newest few, as on Home, without the
 * toolbar; a row opens the client on the Clients page.
 */
export function ClientsTable({ rows, offers, mini }: { rows: ClientRow[]; offers: Offers; mini?: { limit: number } }) {
  const training = coachesTraining(offers)
  const nutrition = coachesNutrition(offers)
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [q, setQ] = useState("")
  // Home's newest few include leads, as anyone just added might be one; only archived clients are left out.
  const [status, setStatus] = useState(mini ? "unarchived" : "current")
  const [app, setApp] = useState("")
  const [sort, setSort] = useState<Sort>(mini ? "recent" : "name")

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase()
    const list = rows.filter((r) => {
      if (status === "unarchived" ? r.status === "archived" : status === "current" ? !["active", "paused"].includes(r.status) : status !== "all" && r.status !== status) return false
      if (app && r.trainingApp !== app && r.nutritionApp !== app) return false
      if (term && ![r.name, r.email, ...r.goals, r.program?.name].some((v) => v?.toLowerCase().includes(term))) return false
      return true
    })
    list.sort((a, b) => {
      if (sort === "next") return (a.nextSession?.at ?? "9").localeCompare(b.nextSession?.at ?? "9")
      if (sort === "recent") return b.createdAt.localeCompare(a.createdAt)
      return a.name.localeCompare(b.name)
    })
    return mini ? list.slice(0, mini.limit) : list
  }, [rows, q, status, app, sort, mini])

  const open = (id: string) => {
    const r = rows.find((x) => x.id === id)
    if (r && getPanelState().shown !== id) setOpening({ id, name: r.name, avatarUrl: r.avatarUrl, status: r.status, goals: r.goals, offers })
    if (mini) return router.push(`/clients?client=${id}`)
    const next = new URLSearchParams(params)
    next.set("client", id)
    router.push(`${pathname}?${next}`, { scroll: false })
  }

  const apps = [...(training ? TRAINING_APPS : []), ...(nutrition ? NUTRITION_APPS : [])].filter((a) => !["other", "none"].includes(a.value) && rows.some((r) => r.trainingApp === a.value || r.nutritionApp === a.value))

  // In a Home card the table runs to the card's edges, its first and last columns inset like the card.
  const first = mini ? "pl-4" : "pl-6"
  const last = mini ? "pr-4" : "pr-6"

  return (
    <div>
      {mini ? null : <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
        <div className="relative min-w-48 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clients" className="pl-8" aria-label="Search clients" />
        </div>
        <StatusFilter value={status} onValueChange={setStatus} />
        {apps.length ? (
          <AppFilter value={app} onValueChange={setApp} used={(a) => apps.some((x) => x.value === a)} />
        ) : null}
        <NativeSelect value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort" className="ml-auto w-44">
          <option value="name">Sort by name</option>
          <option value="next">Sort by next session</option>
          <option value="recent">Newest first</option>
        </NativeSelect>
      </div>}

      {shown.length === 0 ? (
        <EmptyState icon={SearchX} title="No clients match" size="compact">Try another search or filter.</EmptyState>
      ) : (
        <>
          {/* Desktop table */}
          <div className={cn("hidden overflow-x-auto md:block", mini && "-mx-4")}>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-hairline text-left text-xs text-muted-foreground">
                  <Th className={first}>
                    <button className="inline-flex items-center gap-1" onClick={() => setSort("name")}>Client <ArrowUpDown className="size-3" /></button>
                  </Th>
                  <Th>
                    <button className="inline-flex items-center gap-1" onClick={() => setSort("next")}>Next session <ArrowUpDown className="size-3" /></button>
                  </Th>
                  {training ? <Th>Training</Th> : null}
                  <Th>Apps</Th>
                  <Th>Goal</Th>
                  {nutrition ? <Th>Nutrition</Th> : null}
                  <Th className={cn(last, "text-right")}>Contact</Th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} data-client-open onClick={() => open(r.id)} className={cn("cursor-pointer border-b border-hairline transition-colors hover:bg-muted/50", mini && "last:border-b-0")}>
                    <td className={cn("py-2.5 pr-3", first)}>
                      <div className="flex items-center gap-2.5">
                        <ClientAvatar name={r.name} src={r.avatarUrl} />
                        <div className="min-w-0">
                          <div className="truncate font-medium">{r.name}</div>
                          {r.status !== "active" ? <StatusPill status={r.status} className="mt-0.5" /> : mini ? null : <WaiverNote state={r.waiver} />}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 whitespace-nowrap">{r.nextSession?.label ?? <Muted>None booked</Muted>}</td>
                    {training ? (
                      <td className="max-w-48 px-3">
                        {r.program ? (
                          <div className="truncate">{r.program.name}</div>
                        ) : <Muted>Not set</Muted>}
                      </td>
                    ) : null}
                    <td className="px-3"><Apps r={r} offers={offers} /></td>
                    <td className="max-w-64 px-3">{r.goals.length ? <GoalChips goals={r.goals} /> : <Muted>No goals yet</Muted>}</td>
                    {nutrition ? (
                      <td className="px-3 whitespace-nowrap">
                        {r.nutrition ? (
                          <Link href={`/nutrition/${r.nutrition.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">
                            {r.nutrition.calories ? `${r.nutrition.calories} kcal` : r.nutrition.name}
                            {r.nutrition.protein ? <span className="text-muted-foreground"> · {r.nutrition.protein}g P</span> : null}
                          </Link>
                        ) : <Muted>Not set</Muted>}
                      </td>
                    ) : null}
                    <td className={cn("pl-3 text-right", last)}><Contact r={r} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phone cards */}
          <ul className={cn("grid gap-2 md:hidden", !mini && "px-4 pb-4")}>
            {shown.map((r) => (
              <li key={r.id}>
                <button data-client-open onClick={() => open(r.id)} className="flex w-full items-start gap-3 rounded-xl border border-hairline p-3 text-left">
                  <ClientAvatar name={r.name} src={r.avatarUrl} className="size-10" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">{r.name}</span>
                      {r.status !== "active" ? <StatusPill status={r.status} /> : null}
                      <Apps r={r} offers={offers} />
                    </div>
                    <div className="truncate text-sm text-muted-foreground">{r.goals.join(", ") || "No goals yet"}</div>
                    {r.status === "active" && !mini ? <WaiverNote state={r.waiver} /> : null}
                    <div className="mt-1 text-xs text-muted-foreground">
                      {r.nextSession ? `Next: ${r.nextSession.label}` : "No session booked"}
                      {training && r.program ? ` · ${r.program.name}` : ""}
                      {!training && nutrition && r.nutrition ? ` · ${r.nutrition.name}` : ""}
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function Th({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <th className={cn("px-3 py-2 font-medium", className)}>{children}</th>
}

function Muted({ children }: { children: React.ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>
}

function Apps({ r, offers }: { r: ClientRow; offers: Offers }) {
  const t = coachesTraining(offers) ? appOf(TRAINING_APPS, r.trainingApp) : null
  const n = coachesNutrition(offers) ? appOf(NUTRITION_APPS, r.nutritionApp) : null
  const list = [t, n].filter((a) => a && a.value !== "none")
  if (!list.length) return <Muted>–</Muted>
  return (
    <span className="inline-flex gap-1">
      {list.map((a) => <AppIcon key={a!.value} src={a!.icon} label={a!.label} />)}
    </span>
  )
}

function Contact({ r }: { r: ClientRow }) {
  const href = contactHref(r.preferredContact, r.contactHandle, r.email, r.phone)
  if (!href) return <Muted>–</Muted>
  return (
    <a
      href={href}
      target={href.startsWith("http") ? "_blank" : undefined}
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1.5 rounded-md border border-hairline px-2 py-1 text-xs font-medium hover:bg-muted"
    >
      <ContactIcon method={r.preferredContact ?? (r.email ? "email" : "phone")} className="size-3.5 text-muted-foreground" />
      Message
    </a>
  )
}

/** Only when there's something to do, so it goes quiet once everyone's signed. */
function WaiverNote({ state }: { state: ClientRow["waiver"] }) {
  if (!state || state === "signed") return null
  return state === "review"
    ? <div className="text-xs text-brand-text">Health to talk through</div>
    : <div className="text-xs text-muted-foreground">{state === "due" ? "Waiver due an update" : "Waiver not signed"}</div>
}

/** The first two goals as chips, then a count of the rest. */
function GoalChips({ goals }: { goals: string[] }) {
  const shown = goals.slice(0, 2)
  return (
    <div className="flex min-w-0 items-center gap-1" title={goals.join(", ")}>
      {shown.map((g) => <span key={g} className="truncate rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium">{g}</span>)}
      {goals.length > 2 ? <span className="shrink-0 text-xs text-muted-foreground">+{goals.length - 2}</span> : null}
    </div>
  )
}
