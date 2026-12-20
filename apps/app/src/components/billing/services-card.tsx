"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { Globe, Loader2, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { deleteService, saveService, type ServiceInput } from "@/app/(app)/billing/actions"
import { formatMoney } from "@/lib/format"
import { INTERVAL_LABEL } from "@/lib/profile"

export type BillingService = {
  id: string; name: string; description: string | null; price_pence: number
  billing_interval: "one_off" | "week" | "four_weeks" | "month"; published: boolean
}

const INTERVALS = [
  ["month", "per month"], ["four_weeks", "per 4 weeks"], ["week", "per week"], ["one_off", "one-off"],
] as const

/**
 * Billing's Services tab: what the practice sells and what it costs, in one place. Payment requests
 * use these (and invoices will), and the profile can show any of them.
 */
export function ServicesList({ services, currency }: { services: BillingService[]; currency: string }) {
  const [editing, setEditing] = useState<BillingService | "new" | null>(null)
  const onProfile = services.filter((s) => s.published).length

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">
          What you sell and what it costs. Pick them when you request a payment, and choose which to show{" "}
          <Link href="/profile" className="text-foreground underline-offset-2 hover:underline">on your profile</Link>
          {services.length ? <> ({onProfile ? `${onProfile} shown` : "none shown yet"})</> : null}.
        </p>
        <Button size="sm" onClick={() => setEditing("new")}><Plus /> Add service</Button>
      </div>
      {services.length ? (
        <ul className="divide-y divide-hairline border-t border-hairline">
          {services.map((s) => <ServiceRow key={s.id} service={s} currency={currency} onEdit={() => setEditing(s)} />)}
        </ul>
      ) : (
        <div className="grid justify-items-center gap-3 border-t border-hairline px-6 py-14 text-center">
          <div>
            <p className="font-medium">Add your first service</p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">Your coaching packages and their prices, like “1:1 online coaching, £120 a month”. Then request payments for them in a click.</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => setEditing("new")}><Plus /> Add service</Button>
        </div>
      )}
      {editing ? <ServiceDialog initial={editing === "new" ? null : editing} currency={currency} onClose={() => setEditing(null)} /> : null}
    </div>
  )
}

function ServiceRow({ service: s, currency, onEdit }: { service: BillingService; currency: string; onEdit: () => void }) {
  const [deleting, startDelete] = useTransition()
  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-6">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 font-medium">
          <span className="truncate">{s.name}</span>
          {s.published ? (
            <Link href="/profile" className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-1.5 py-px text-[11px] font-normal text-muted-foreground hover:text-foreground">
              <Globe className="size-3" /> On profile
            </Link>
          ) : null}
        </div>
        {s.description ? <div className="truncate text-sm text-muted-foreground">{s.description}</div> : null}
      </div>
      <div className="shrink-0 font-medium tabular-nums">
        {formatMoney(s.price_pence, currency)}<span className="font-normal text-muted-foreground">{INTERVAL_LABEL[s.billing_interval] || " one-off"}</span>
      </div>
      <div className="flex shrink-0 items-center">
        <Button size="icon-sm" variant="ghost" aria-label={`Edit ${s.name}`} onClick={onEdit}><Pencil /></Button>
        <Button size="icon-sm" variant="ghost" aria-label={`Delete ${s.name}`} disabled={deleting} onClick={() => {
          if (!confirm(`Delete “${s.name}”?${s.published ? " It comes off your profile too." : ""} Payment requests already made for it aren't affected.`)) return
          startDelete(async () => {
            const res = await deleteService(s.id)
            if (res.error) toast.error(res.error)
            else toast.success("Service deleted")
          })
        }}>{deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}</Button>
      </div>
    </li>
  )
}

function ServiceDialog({ initial, currency, onClose }: { initial: BillingService | null; currency: string; onClose: () => void }) {
  const [name, setName] = useState(initial?.name ?? "")
  const [description, setDescription] = useState(initial?.description ?? "")
  const [price, setPrice] = useState(initial ? (initial.price_pence / 100).toString() : "")
  const [interval, setBilled] = useState<ServiceInput["billing_interval"]>(initial?.billing_interval ?? "month")
  const [pending, start] = useTransition()
  const symbol = currency === "GBP" ? "£" : currency === "EUR" ? "€" : "$"

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    start(async () => {
      const res = await saveService({
        id: initial?.id, name, description: description.trim() || null,
        price_pence: Math.round((Number.parseFloat(price) || 0) * 100), billing_interval: interval,
      })
      if (res.error) return void toast.error(res.error)
      toast.success(initial ? "Service saved" : "Service added")
      onClose()
    })
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit service" : "Add a service"}</DialogTitle>
          <DialogDescription>
            {initial?.published ? "Changes show on your profile too." : "You can show it on your profile from the Profile page."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="svc-name">Name</Label>
            <Input id="svc-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Online coaching" maxLength={120} required autoFocus />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="svc-desc">What&apos;s included</Label>
            <Input id="svc-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Program, check-ins, chat" maxLength={500} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="svc-price">Price</Label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">{symbol}</span>
                <Input id="svc-price" inputMode="decimal" className="pl-7" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="150" />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="svc-interval">Billed</Label>
              <NativeSelect id="svc-interval" value={interval} onChange={(e) => setBilled(e.target.value as ServiceInput["billing_interval"])}>
                {INTERVALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </NativeSelect>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : null} {initial ? "Save" : "Add service"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
