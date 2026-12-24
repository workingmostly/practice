"use client"

import { useMemo, useOptimistic, useState, useTransition } from "react"
import { ArrowUpRight, Loader2, Mail, Medal, Minus, Plus, Search, SearchX } from "lucide-react"
import { toast } from "sonner"
import { setExtraSeats, setPerks } from "@/app/(app)/admin/actions"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import type { Account } from "@/lib/data/admin"
import { formatDay, formatWhen } from "@/lib/format"
import { FREE_CLIENTS, pounds, SEAT_PENCE } from "@/lib/plan"
import { PROFILE_HOST } from "@/lib/profile"

const nameOf = (a: Account) => a.name ?? a.email ?? "Unknown"
const planOf = (a: Account) => (!a.workspaceId ? null : a.unlimited ? "Unlimited" : a.paidSeats !== null ? "Pro" : "Free")
/** "3 of 4 seats", or just the clients when there's no limit. */
const seatsOf = (a: Account) => {
  if (a.unlimited) return `${a.activeClients} active`
  return `${a.activeClients} of ${Math.max(FREE_CLIENTS + a.extraSeats + (a.paidSeats ?? 0), a.activeClients)} seats`
}

const FILTERS: Record<string, { label: string; has: (a: Account) => boolean }> = {
  all: { label: "Everyone", has: () => true },
  founder: { label: "Founding coaches", has: (a) => a.founder },
  unlimited: { label: "Unlimited", has: (a) => a.unlimited },
  paying: { label: "Paying", has: (a) => a.paidSeats !== null },
  unset: { label: "Not set up yet", has: (a) => !a.workspaceId },
}

/** Every account, laid out like Clients. A row opens the coach, with everything that can be given to them. */
export function Accounts({ accounts, activeThisWeek }: { accounts: Account[]; activeThisWeek: number }) {
  const [q, setQ] = useState("")
  const [filter, setFilter] = useState("all")
  // The last one opened stays while the panel slides away. Read from the list, so a change shows at once.
  const [shownId, setShownId] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const account = accounts.find((a) => a.id === shownId)
  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    return accounts.filter((a) => FILTERS[filter].has(a) && (!term || [a.name, a.email, a.practice, a.handle].some((v) => v?.toLowerCase().includes(term))))
  }, [accounts, q, filter])
  const show = (a: Account) => { setShownId(a.id); setOpen(true) }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
        <div className="relative min-w-48 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search accounts" className="h-9 pl-8" aria-label="Search accounts" />
        </div>
        <NativeSelect value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Show" className="w-44">
          {Object.entries(FILTERS).map(([v, f]) => <option key={v} value={v}>{f.label}</option>)}
        </NativeSelect>
        <p className="ml-auto hidden text-sm text-muted-foreground tabular-nums sm:block">{accounts.length} accounts, {activeThisWeek} signed in this week</p>
      </div>

      {list.length === 0 ? <EmptyState icon={SearchX} title="No accounts match" size="compact">Try another search or filter.</EmptyState> : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-hairline text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 pl-6 font-medium">Coach</th>
                  <th className="px-3 py-2 font-medium">Practice</th>
                  <th className="px-3 py-2 font-medium">Plan</th>
                  <th className="px-3 py-2 font-medium">Joined</th>
                  <th className="py-2 pr-6 pl-3 text-right font-medium">Last sign-in</th>
                </tr>
              </thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.id} onClick={() => show(a)} className="cursor-pointer border-b border-hairline transition-colors hover:bg-muted/50">
                    <td className="max-w-72 py-2.5 pr-3 pl-6">
                      <button type="button" className="flex w-full items-center gap-2.5 text-left outline-none focus-visible:underline">
                        <ClientAvatar name={nameOf(a)} />
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5 font-medium"><span className="truncate">{nameOf(a)}</span>{a.founder ? <Founder /> : null}</span>
                          {a.name ? <span className="block truncate text-xs text-muted-foreground">{a.email}</span> : null}
                        </span>
                      </button>
                    </td>
                    <td className="max-w-56 truncate px-3">{a.practice ?? <span className="text-muted-foreground">Not set up yet</span>}</td>
                    <td className="px-3 whitespace-nowrap">
                      {planOf(a) ? <>{planOf(a)}<span className="text-muted-foreground tabular-nums"> · {seatsOf(a)}</span></> : <span className="text-muted-foreground">–</span>}
                    </td>
                    <td className="px-3 whitespace-nowrap">{formatDay(a.signedUpAt)}</td>
                    <td className="pr-6 pl-3 text-right whitespace-nowrap">{a.lastSignInAt ? formatWhen(a.lastSignInAt) : <span className="text-muted-foreground">Never</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="grid gap-2 px-4 pb-4 md:hidden">
            {list.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => show(a)} className="flex w-full items-start gap-3 rounded-xl border border-hairline p-3 text-left">
                  <ClientAvatar name={nameOf(a)} className="size-10" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 font-medium"><span className="truncate">{nameOf(a)}</span>{a.founder ? <Founder /> : null}</span>
                    <span className="block truncate text-sm text-muted-foreground">{a.practice ?? "Not set up yet"}</span>
                    {planOf(a) ? <span className="mt-1 block text-xs text-muted-foreground">{planOf(a)} · {seatsOf(a)}</span> : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <Sheet open={open && Boolean(account)} onOpenChange={setOpen}>
        <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          {account ? <AccountPanel key={account.id} account={account} /> : null}
        </SheetContent>
      </Sheet>
    </>
  )
}

function Founder() {
  return <Medal role="img" aria-label="Founding coach" className="size-3.5 shrink-0 text-muted-foreground" />
}

function AccountPanel({ account: a }: { account: Account }) {
  return (
    <>
      <SheetHeader className="flex-row items-center gap-3 p-5 pb-0">
        <ClientAvatar name={nameOf(a)} className="size-11" />
        <div className="min-w-0 pr-8">
          <SheetTitle className="truncate">{nameOf(a)}</SheetTitle>
          <SheetDescription className="truncate">{a.practice ?? "No practice yet"}</SheetDescription>
        </div>
      </SheetHeader>

      <div className="grid gap-6 px-5 pb-6">
        <div className="flex flex-wrap gap-2">
          {a.email ? <Button size="sm" variant="outline" asChild><a href={`mailto:${a.email}`}><Mail /> Email</a></Button> : null}
          {a.handle ? <Button size="sm" variant="outline" asChild><a href={`/p/${a.handle}`} target="_blank" rel="noreferrer">Public profile <ArrowUpRight /></a></Button> : null}
        </div>

        {a.workspaceId ? <Perks a={a} workspaceId={a.workspaceId} handle={a.handle ?? ""} /> : (
          <p className="rounded-xl border border-hairline p-4 text-muted-foreground">They haven’t set up their practice yet. Once they have, you can make them a founding coach or give them everything free here.</p>
        )}

        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2">
          <Fact label="Email">{a.email ?? "–"}</Fact>
          {a.handle ? <Fact label="Profile">{PROFILE_HOST}/{a.handle}</Fact> : null}
          {a.workspaceId ? <Fact label="Clients">{a.activeClients} active, {a.clients} in all</Fact> : null}
          {a.paidSeats !== null && !a.unlimited ? <Fact label="Pays">{pounds(a.paidSeats * SEAT_PENCE)} a month for {a.paidSeats} seat{a.paidSeats === 1 ? "" : "s"}</Fact> : null}
          <Fact label="Joined">{formatDay(a.signedUpAt)}</Fact>
          <Fact label="Last sign-in">{a.lastSignInAt ? formatWhen(a.lastSignInAt) : "Never"}</Fact>
        </dl>
      </div>
    </>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return <><dt className="text-muted-foreground">{label}</dt><dd className="truncate text-right">{children}</dd></>
}

/** What Practice can give a coach: the badge, everything free, or a few more seats. */
function Perks({ a, workspaceId, handle }: { a: Account; workspaceId: string; handle: string }) {
  const [pending, start] = useTransition()
  const [now, set] = useOptimistic({ founder: a.founder, unlimited: a.unlimited }, (s, change: { founder?: boolean; unlimited?: boolean }) => ({ ...s, ...change }))
  // Only asked when they're paying, as it ends that.
  const [asking, setAsking] = useState(false)
  const paying = a.paidSeats !== null && !a.unlimited

  const save = (change: { founder?: boolean; unlimited?: boolean }, done: string) => {
    setAsking(false)
    start(async () => {
      set(change)
      const res = await setPerks({ workspaceId, handle, ...change })
      if (res.error) toast.error(res.error)
      else toast.success(done)
    })
  }
  const name = nameOf(a)

  return (
    <div className="divide-y divide-hairline rounded-xl border border-hairline">
      <Row label="Founding coach" about="A thank-you badge on their Home.">
        <Switch checked={now.founder} disabled={pending} aria-label="Founding coach" onCheckedChange={(on) => save({ founder: on }, on ? `${name} is a founding coach` : "Badge taken away")} />
      </Row>
      <div>
        <Row label="Everything, free forever" about="Unlimited clients and all of Pro. They’re never charged.">
          <Switch
            checked={now.unlimited} disabled={pending} aria-label="Everything, free forever"
            onCheckedChange={(on) => { if (on && paying) setAsking(true); else save({ unlimited: on }, on ? `${name} has everything, free` : `${name} is back on the free plan`) }}
          />
        </Row>
        {asking ? (
          <div role="alert" className="mx-4 mb-4 grid gap-3 rounded-lg bg-muted p-3">
            <p>This cancels the {pounds(a.paidSeats! * SEAT_PENCE)} a month they pay now, straight away. It doesn’t refund this month.</p>
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>Not now</Button>
              <Button size="sm" onClick={() => save({ unlimited: true }, `${name} has everything, free`)}>Cancel it and turn on</Button>
            </div>
          </div>
        ) : null}
      </div>
      {now.unlimited ? null : <Seats key={a.extraSeats} a={a} workspaceId={workspaceId} />}
    </div>
  )
}

function Row({ label, about, children }: { label: string; about: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 p-4">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{label}</p>
        <p className="text-muted-foreground">{about}</p>
      </div>
      {children}
    </div>
  )
}

/** Free seats on top of the ones everyone gets. Unlike everything free, they don't turn on Pro. */
function Seats({ a, workspaceId }: { a: Account; workspaceId: string }) {
  const [seats, setSeats] = useState(a.extraSeats)
  const [pending, start] = useTransition()
  const changed = seats !== a.extraSeats
  return (
    <div>
      <Row label="Extra free seats" about={`On top of the ${FREE_CLIENTS} everyone gets. Doesn’t include Pro.`}>
        <span className="flex items-center gap-1">
          <Button type="button" size="icon-sm" variant="outline" className="rounded-full" aria-label="One fewer" disabled={pending || seats <= 0} onClick={() => setSeats(seats - 1)}><Minus /></Button>
          <input
            type="text" inputMode="numeric" value={seats} aria-label="Extra free seats" disabled={pending}
            onChange={(e) => setSeats(Math.min(Number(e.target.value.replace(/\D/g, "")) || 0, 500))}
            className="w-10 rounded-md bg-transparent text-center text-base font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <Button type="button" size="icon-sm" variant="outline" className="rounded-full" aria-label="One more" disabled={pending || seats >= 500} onClick={() => setSeats(seats + 1)}><Plus /></Button>
        </span>
      </Row>
      {changed ? (
        <div className="flex items-center justify-end gap-2 px-4 pb-4">
          <p className="mr-auto text-muted-foreground">{FREE_CLIENTS + seats} free seats in all{a.paidSeats !== null ? ", from their next bill" : ""}</p>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => setSeats(a.extraSeats)}>Undo</Button>
          <Button size="sm" disabled={pending} onClick={() => start(async () => {
            const res = await setExtraSeats({ workspaceId, seats })
            if (res.error) toast.error(res.error)
            else toast.success(`${nameOf(a)} now has ${FREE_CLIENTS + seats} free seats`)
          })}>{pending ? <Loader2 className="animate-spin" /> : null} Save</Button>
        </div>
      ) : null}
    </div>
  )
}
