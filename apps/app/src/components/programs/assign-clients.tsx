"use client"

import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { Loader2, UserPlus, Users, X } from "lucide-react"
import { toast } from "sonner"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { formatDay } from "@/lib/format"
import { EmptyState } from "@/components/empty-state"

type Person = { id: string; name: string; avatar_url: string | null; since: string }

/** Who's on this program or plan, with a dialog to add more clients. */
export function AssignClients({
  noun, assigned, clients, onAssign, onRemove, actions,
}: {
  noun: string
  /** Extra buttons for each client on it, such as playing the workout with them. */
  actions?: (person: Person) => React.ReactNode
  assigned: Person[]
  clients: { id: string; name: string }[]
  onAssign: (ids: string[]) => Promise<void>
  onRemove: (id: string) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [q, setQ] = useState("")
  const [pending, start] = useTransition()
  const onIt = useMemo(() => new Set(assigned.map((a) => a.id)), [assigned])
  const options = clients.filter((c) => !onIt.has(c.id) && c.name.toLowerCase().includes(q.trim().toLowerCase()))

  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="text-sm font-semibold">Clients on this {noun}</h2>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}><UserPlus /> Assign</Button>
      </div>
      {assigned.length ? (
        <ul className="divide-y divide-hairline rounded-xl border border-hairline">
          {assigned.map((a) => (
            <li key={a.id} className="flex items-center gap-2.5 px-3 py-2 text-sm">
              <ClientAvatar name={a.name} src={a.avatar_url} className="size-7" />
              <Link href={`/clients?client=${a.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{a.name}</Link>
              <span className="hidden text-xs text-muted-foreground sm:inline xl:hidden 2xl:inline">since {formatDay(a.since)}</span>
              {actions?.(a)}
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={`Take ${a.name} off this ${noun}`}
                disabled={pending}
                onClick={() => start(async () => { await onRemove(a.id); toast.success(`${a.name} taken off`) })}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Users} title={`No clients on this ${noun} yet`} size="compact" className="max-w-none rounded-xl border border-dashed border-hairline py-6" />
      )}

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setPicked([]); setQ("") } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign this {noun}</DialogTitle>
            <DialogDescription>It becomes each client&apos;s current {noun}, replacing the one they&apos;re on.</DialogDescription>
          </DialogHeader>
          {clients.length ? (
            <>
              <Input placeholder="Search clients" value={q} onChange={(e) => setQ(e.target.value)} />
              <ul className="max-h-72 overflow-y-auto">
                {options.map((c) => (
                  <li key={c.id}>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                      <Checkbox
                        checked={picked.includes(c.id)}
                        onCheckedChange={(v) => setPicked((p) => (v ? [...p, c.id] : p.filter((x) => x !== c.id)))}
                      />
                      {c.name}
                    </label>
                  </li>
                ))}
                {!options.length ? <li><EmptyState icon={Users} title="No other clients" size="compact" className="py-5" /></li> : null}
              </ul>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Add a client first. <Link href="/clients?new=1" className="underline">Add client</Link></p>
          )}
          <DialogFooter>
            <Button
              disabled={!picked.length || pending}
              onClick={() => start(async () => {
                await onAssign(picked)
                toast.success(`Assigned to ${picked.length} client${picked.length === 1 ? "" : "s"}`)
                setOpen(false)
                setPicked([])
              })}
            >
              {pending ? <Loader2 className="animate-spin" /> : null}
              Assign{picked.length ? ` to ${picked.length}` : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
