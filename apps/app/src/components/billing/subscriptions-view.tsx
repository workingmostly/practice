"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { MoreHorizontal, Pause, Play, Plus, Repeat, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cancelSubscription, setSubscriptionPaused } from "@/app/(app)/billing/actions"
import type { BankDetails } from "@/lib/banks"
import { formatMoney } from "@/lib/format"
import { INTERVAL_NOUN, monthlyPence, type Interval, type SubscriptionStatus } from "@/lib/subscriptions"
import { cn } from "@/lib/utils"
import { RequestDialog, type Client, type Service } from "./billing-view"

export type Subscription = {
  id: string; description: string; amount_pence: number; currency: string
  interval: Interval; method: "stripe" | "bank" | "manual"; status: SubscriptionStatus
  next: string | null; started: string
  client: { id: string; name: string } | null
}

const METHOD_LABEL = { stripe: "Card, through Stripe", bank: "Bank transfer", manual: "Paid another way" } as const

const STATUS: Record<SubscriptionStatus, { label: string; className: string }> = {
  active: { label: "Active", className: "bg-emerald-50 text-emerald-800" },
  pending: { label: "Waiting to start", className: "bg-sky-50 text-sky-800" },
  past_due: { label: "Payment failed", className: "bg-red-50 text-red-700" },
  paused: { label: "Paused", className: "bg-amber-50 text-amber-800" },
  cancelled: { label: "Cancelled", className: "bg-muted text-muted-foreground" },
}

/** Billing's Subscriptions tab: everyone paying every week, 4 weeks or month, and what's due next. */
export function SubscriptionsView({ subscriptions, clients, services, currency, stripeReady, bank, practice }: {
  subscriptions: Subscription[]; clients: Client[]; services: Service[]; currency: string; stripeReady: boolean; bank: BankDetails | null; practice: string
}) {
  const [filter, setFilter] = useState<"current" | "cancelled">("current")
  const [creating, setCreating] = useState(false)
  const current = subscriptions.filter((s) => s.status !== "cancelled")
  const shown = filter === "current" ? current : subscriptions.filter((s) => s.status === "cancelled")
  const running = subscriptions.filter((s) => s.status === "active" || s.status === "past_due")
  const monthly = running.reduce((t, s) => t + monthlyPence(s.amount_pence, s.interval), 0)
  const attention = subscriptions.filter((s) => s.status === "past_due").length

  return (
    <div>
      <div className="grid gap-3 px-4 pt-5 sm:grid-cols-3 sm:px-6">
        <Stat label="Active subscriptions" value={String(running.length)} />
        <Stat label="Coming in each month" value={formatMoney(monthly, currency)} hint="On average, from active subscriptions" />
        <Stat label="Payments failing" value={String(attention)} warn={attention > 0} />
      </div>

      <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
        <div className="flex rounded-lg border border-hairline p-0.5">
          {([["current", "Current"], ["cancelled", "Cancelled"]] as const).map(([v, l]) => (
            <button key={v} onClick={() => setFilter(v)} className={cn("rounded-md px-2.5 py-1 text-sm", filter === v ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}>{l}</button>
          ))}
        </div>
        <Button size="sm" className="ml-auto" onClick={() => setCreating(true)}><Plus /> New subscription</Button>
      </div>

      {shown.length ? (
        <ul className="divide-y divide-hairline border-t border-hairline">
          {shown.map((s) => <Row key={s.id} sub={s} />)}
        </ul>
      ) : filter === "current" ? (
        <div className="grid justify-items-center gap-3 border-t border-hairline px-6 py-14 text-center">
          <span className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground"><Repeat className="size-5" /></span>
          <div>
            <p className="font-medium">No subscriptions yet</p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Have a client pay every week, 4 weeks or month: by card through Stripe, which takes each payment, or by bank transfer, with each request added on its due date.
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => setCreating(true)}><Plus /> New subscription</Button>
        </div>
      ) : (
        <p className="border-t border-hairline px-6 py-12 text-center text-sm text-muted-foreground">No cancelled subscriptions.</p>
      )}

      {creating ? (
        <RequestDialog clients={clients} services={services} currency={currency} stripeReady={stripeReady} bank={bank} practice={practice}
          defaultClient={null} defaultRepeat="month" onClose={() => setCreating(false)} />
      ) : null}
    </div>
  )
}

function Row({ sub: s }: { sub: Subscription }) {
  const [pending, start] = useTransition()
  const status = STATUS[s.status]
  const when = s.status === "pending" ? "Starts when they pay the link"
    : s.status === "cancelled" ? `Started ${s.started}`
    : s.status === "paused" ? "No payments while paused"
    : s.next ? `Next payment ${s.next}` : null
  const run = (fn: () => Promise<{ error?: string }>, done: string) => start(async () => {
    const res = await fn()
    if (res.error) toast.error(res.error)
    else toast.success(done)
  })

  return (
    <li className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-6", pending && "opacity-60")}>
      <div className="min-w-48 flex-1">
        <div className="font-medium">
          {s.client ? <Link href={`/clients/${s.client.id}`} className="hover:underline">{s.client.name}</Link> : "No client"}
          <span className="font-normal text-muted-foreground"> · {s.description}</span>
        </div>
        <div className="text-sm text-muted-foreground">{[METHOD_LABEL[s.method], when].filter(Boolean).join(" · ")}</div>
      </div>
      <span className="font-medium tabular-nums">
        {formatMoney(s.amount_pence, s.currency)}<span className="font-normal text-muted-foreground"> / {INTERVAL_NOUN[s.interval]}</span>
      </span>
      <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", status.className)}>{status.label}</span>
      {s.status !== "cancelled" ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="Options" disabled={pending}><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44">
            {s.status === "active" || s.status === "past_due" ? (
              <DropdownMenuItem onSelect={() => run(() => setSubscriptionPaused(s.id, true), "Subscription paused")}><Pause /> Pause</DropdownMenuItem>
            ) : null}
            {s.status === "paused" ? (
              <DropdownMenuItem onSelect={() => run(() => setSubscriptionPaused(s.id, false), "Subscription carries on")}><Play /> Carry on</DropdownMenuItem>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => {
              const what = s.method === "stripe" ? (s.status === "pending" ? " The payment link stops working." : " Stripe stops taking payments straight away.") : " No more payment requests are added."
              if (confirm(`Cancel ${s.client?.name ?? "this"}'s subscription?${what} This can't be undone.`)) run(() => cancelSubscription(s.id), "Subscription cancelled")
            }} className="whitespace-nowrap"><X /> Cancel subscription</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : <span className="size-8" aria-hidden />}
    </li>
  )
}

function Stat({ label, value, hint, warn }: { label: string; value: string; hint?: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border border-hairline px-4 py-3" title={hint}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={warn ? "mt-1 text-xl font-semibold text-destructive" : "mt-1 text-xl font-semibold tabular-nums"}>{value}</div>
    </div>
  )
}
