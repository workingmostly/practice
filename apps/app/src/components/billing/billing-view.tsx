"use client"

import Link from "next/link"
import { useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Check, Copy, ExternalLink, Eye, Loader2, MoreHorizontal, Plus, Receipt, SearchX, Send, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { createPaymentRequest, deleteInvoice, setInvoiceStatus } from "@/app/(app)/billing/actions"
import { messageHref } from "@/lib/clients"
import { ContactIcon } from "@/components/clients/contact-icon"
import type { BankDetails } from "@/lib/banks"
import { payMessage, wayLabel, type PayPractice, type PaymentRequest } from "@/lib/pay"
import type { Reminder } from "@/lib/reminders"
import { PayPreview } from "@/components/pay/pay-preview"
import { transferReference, type Interval } from "@/lib/subscriptions"
import { RemindButton, RemindDialog } from "./remind-dialog"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"
import { EmptyState } from "@/components/empty-state"

export type Invoice = {
  id: string; description: string; amount_pence: number; currency: string; status: string; kind: string
  /** The page the client pays on, when it has one. url is Stripe's own page, for a renewal it takes. */
  link: string | null; ways: string[]; transferSent: boolean
  url: string | null; reference: string | null; created: string; due: string | null
  /** The day it was due, as a date. */
  dueOn?: string | null
  /** One payment of a subscription. */
  repeats: boolean
  client: { id: string; name: string; email: string | null; phone: string | null; preferred_contact: string | null; contact_handle: string | null } | null
  /** The nudge to send while it's unpaid. */
  reminder: Reminder | null
}
export type Client = { id: string; name: string }
export type Service = { id: string; name: string; price_pence: number; billing_interval: string }
type Method = "either" | "stripe" | "bank" | "manual"
type Repeat = "one_off" | "week" | "four_weeks" | "month"

const STATUS: Record<string, { label: string; className: string }> = {
  open: { label: "Unpaid", className: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
  paid: { label: "Paid", className: "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300" },
  failed: { label: "Failed", className: "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300" },
  void: { label: "Void", className: "bg-muted text-muted-foreground" },
  draft: { label: "Draft", className: "bg-muted text-muted-foreground" },
}
/** The client says they've sent it: time to check the bank, then mark it paid. */
const TRANSFER_SENT = { label: "Transfer sent", className: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" }

export function BillingView({ invoices, clients, services, currency, stripeReady, bank, practice, notice }: {
  invoices: Invoice[]; clients: Client[]; services: Service[]; currency: string; stripeReady: boolean; bank: BankDetails | null; practice: PayPractice
  /** Shown under the toolbar, above the list: ways to get paid still to set up. */
  notice?: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [filter, setFilter] = useState("all")
  const [creating, setCreating] = useState(params.get("new") === "1")
  const [reminding, setReminding] = useState<Reminder | null>(null)
  const [, start] = useTransition()
  const shown = invoices.filter((i) => filter === "all" || (filter === "unpaid" ? ["open", "failed"].includes(i.status) : i.status === filter))

  const close = () => {
    setCreating(false)
    if (params.get("new")) router.replace(pathname, { scroll: false })
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
        <div className="flex rounded-lg border border-hairline p-0.5">
          {[["all", "All"], ["unpaid", "Unpaid"], ["paid", "Paid"], ["void", "Void"]].map(([v, l]) => (
            <button key={v} onClick={() => setFilter(v)} className={cn("rounded-md px-2.5 py-1 text-sm", filter === v ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}>{l}</button>
          ))}
        </div>
        <Button size="sm" className="ml-auto" onClick={() => setCreating(true)}><Plus /> Request payment</Button>
      </div>
      {notice}

      {shown.length ? (
        <ul className="divide-y divide-hairline border-t border-hairline">
          {shown.map((i) => {
            const owed = i.status === "open" || i.status === "failed"
            const s = owed && i.transferSent ? TRANSFER_SENT : STATUS[i.status] ?? STATUS.open
            // Its own page to pay on, or for a renewal that failed, the one Stripe made.
            const link = owed ? i.link ?? i.url : null
            const send = link && i.client ? messageHref(i.client, i.description, payMessage(i.client.name.split(" ")[0], i.description, link)) : null
            // They say the transfer is on its way: check the bank first. Chasing it is in the menu.
            const remind = i.reminder && !i.transferSent
            return (
              <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-6">
                <div className="min-w-48 flex-1">
                  <div className="font-medium">{i.description}</div>
                  <div className="text-sm text-muted-foreground">
                    {[i.client?.name ?? "No client", i.created, i.due ? `due ${i.due}` : null, wayLabel(i.ways) ?? (i.kind === "payment_link" ? "Card" : "Manual"), i.repeats ? "Subscription" : null, i.reference ? `ref ${i.reference}` : null, i.reminder?.last].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <span className="font-medium tabular-nums">{formatMoney(i.amount_pence, i.currency)}</span>
                <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", s.className)}>{s.label}</span>
                <div className="flex items-center gap-1">
                  {remind ? <RemindButton reminder={i.reminder!} onClick={() => setReminding(i.reminder)} /> : null}
                  {link ? (
                    <Button size={remind ? "icon-sm" : "sm"} variant={remind ? "ghost" : "outline"} aria-label="Copy link" title="Copy link" onClick={() => { navigator.clipboard.writeText(link); toast.success("Link copied") }}><Copy />{remind ? null : " Copy link"}</Button>
                  ) : null}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="Options"><MoreHorizontal /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {send ? <DropdownMenuItem asChild><a href={send.href} target={send.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer"><Send /> Send the link by {send.label}</a></DropdownMenuItem> : null}
                      {i.reminder && !remind ? <DropdownMenuItem onSelect={() => setReminding(i.reminder)}><ContactIcon method={send?.method} /> Send reminder</DropdownMenuItem> : null}
                      {link ? <DropdownMenuItem asChild><a href={link} target="_blank" rel="noreferrer"><ExternalLink /> See what they see</a></DropdownMenuItem> : null}
                      {i.status !== "paid" ? <DropdownMenuItem onSelect={() => start(async () => { await setInvoiceStatus(i.id, "paid"); toast.success("Marked as paid") })}><Check /> Mark as paid</DropdownMenuItem> : null}
                      {i.status === "paid" ? <DropdownMenuItem onSelect={() => start(async () => { await setInvoiceStatus(i.id, "open"); toast.success("Marked as unpaid") })}>Mark as unpaid</DropdownMenuItem> : null}
                      {i.status !== "void" ? <DropdownMenuItem onSelect={() => { if (confirm("Void this request? Its link stops working.")) start(async () => { await setInvoiceStatus(i.id, "void"); toast.success("Voided") }) }}>Void</DropdownMenuItem> : null}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => { if (confirm("Delete this payment request?")) start(async () => { await deleteInvoice(i.id); toast.success("Deleted") }) }}><Trash2 /> Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="border-t border-hairline">
          {invoices.length ? (
            <EmptyState icon={SearchX} title="No payments here" size="compact">Try another filter.</EmptyState>
          ) : (
            <EmptyState icon={Receipt} title="No payments yet">Request a payment and send the link to your client. It shows here, and is marked paid when they pay.</EmptyState>
          )}
        </div>
      )}

      {reminding ? <RemindDialog reminder={reminding} onClose={() => setReminding(null)} /> : null}
      {creating ? <RequestDialog clients={clients} services={services} currency={currency} stripeReady={stripeReady} bank={bank} practice={practice} defaultClient={params.get("client")} onClose={close} /> : null}
    </div>
  )
}

/**
 * Requests a payment, once or repeating (a subscription). Billing's Payments tab opens it as a one-off;
 * Subscriptions opens it repeating monthly.
 */
export function RequestDialog({ clients, services, currency, stripeReady, bank, practice, defaultClient, defaultRepeat = "one_off", onClose }: {
  clients: Client[]; services: Service[]; currency: string; stripeReady: boolean; bank: BankDetails | null; practice: PayPractice; defaultClient: string | null
  defaultRepeat?: Repeat; onClose: () => void
}) {
  const [repeat, setRepeat] = useState<Repeat>(defaultRepeat)
  const repeating = repeat !== "one_off"
  const [client, setClient] = useState(defaultClient ?? "")
  const [service, setService] = useState("")
  const [description, setDescription] = useState("")
  const [amount, setAmount] = useState("")
  const [due, setDue] = useState("")
  const [picked, setPicked] = useState<Method>(stripeReady && bank ? "either" : stripeReady ? "stripe" : bank ? "bank" : "manual")
  // Card subscriptions renew by themselves and transfers don't, so a subscription is one or the other.
  const method = repeating && picked === "either" ? "stripe" : picked
  const [made, setMade] = useState<{ url: string; message: string; send?: { href: string; label: string; method: string } | null } | null>(null)
  const [pending, start] = useTransition()
  // On a small screen the page they'll get takes the form's place, rather than sitting beside it.
  const [looking, setLooking] = useState(false)
  const page: PaymentRequest | null = method === "manual" ? null : {
    ...practice, currency, description: description.trim() || "What it's for", amount_pence: Math.round((Number.parseFloat(amount) || 0) * 100), status: "open",
    due_on: method === "stripe" && repeating ? null : due || null, interval: repeating ? (repeat as Interval) : null,
    card: method !== "bank", bank: method === "stripe" ? null : bank, transfer_sent: false,
    // The last four characters are picked when the link is made.
    reference: method === "stripe" ? null : transferReference(clients.find((c) => c.id === client)?.name ?? null).replace(/.{4}$/, "••••"),
  }
  const symbol = currency === "GBP" ? "£" : currency === "EUR" ? "€" : "$"

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)] overflow-y-auto sm:max-w-md md:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{made ? "Payment link ready" : repeating ? "Start a subscription" : "Request a payment"}</DialogTitle>
          <DialogDescription>
            {made ? (method === "bank" && repeating ? "Send this for the first payment. Practice adds each next one to Billing on its due date, with its own link."
                : method === "bank" ? "Send this to your client. Mark it paid when the money arrives."
                : repeating ? "Send this to your client. When they pay, the subscription starts and Stripe takes each payment after that."
                : method === "either" ? "Send this to your client. Card payments are marked paid for you. For a transfer, mark it paid when the money arrives."
                : "Send this to your client. It's marked paid when they pay.")
              : method === "manual" ? (repeating ? "Practice adds each payment to Billing on its due date, for you to collect and mark paid." : "Record a payment you collect another way, like cash.")
              : "Practice makes a page for your client to pay on. The money goes straight to you."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid min-w-0 gap-6 md:grid-cols-[minmax(0,1fr)_320px]">
        {made ? (
          <div className="grid min-w-0 content-start gap-3">
            <Input readOnly aria-label="Payment link" value={made.url} onFocus={(e) => e.target.select()} />
            <DialogFooter className="mx-0 mt-1 mb-0 border-0 bg-transparent p-0">
              <Button variant="outline" asChild><a href={made.url} target="_blank" rel="noreferrer"><ExternalLink /> See the page</a></Button>
              <Button variant={made.send ? "outline" : "default"} onClick={() => { navigator.clipboard.writeText(made.url); toast.success("Link copied") }}><Copy /> Copy link</Button>
              {made.send ? <Button asChild><a href={made.send.href} target={made.send.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer"><ContactIcon method={made.send.method} /> Send by {made.send.label}</a></Button> : null}
            </DialogFooter>
          </div>
        ) : (
          <form
            className={cn("grid min-w-0 content-start gap-4", looking && "max-md:hidden")}
            onSubmit={(e) => {
              e.preventDefault()
              start(async () => {
                const res = await createPaymentRequest({
                  client_id: client || null, service_id: service || null, description,
                  amount_pence: Math.round((Number.parseFloat(amount) || 0) * 100), due_on: due || null, method, repeat,
                })
                if (res.error) toast.error(res.error)
                else if (res.url && res.message) setMade({ url: res.url, message: res.message, send: res.send })
                else { toast.success(repeating ? "Subscription started" : "Payment request recorded"); onClose() }
              })
            }}
          >
            <div className="grid gap-1.5">
              <Label htmlFor="b-client">Client</Label>
              <NativeSelect id="b-client" value={client} onChange={(e) => setClient(e.target.value)}>
                <option value="">No client</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </NativeSelect>
            </div>
            {services.length ? (
              <div className="grid gap-1.5">
                <Label htmlFor="b-service">Service</Label>
                <NativeSelect id="b-service" value={service} onChange={(e) => {
                  const s = services.find((x) => x.id === e.target.value)
                  setService(e.target.value)
                  if (s) { setDescription(s.name); setAmount((s.price_pence / 100).toString()); setRepeat(s.billing_interval as Repeat) }
                }}>
                  <option value="">Custom amount</option>
                  {services.map((s) => <option key={s.id} value={s.id}>{s.name} · {formatMoney(s.price_pence, currency)}{s.billing_interval === "month" ? " a month" : s.billing_interval === "week" ? " a week" : s.billing_interval === "four_weeks" ? " every 4 weeks" : ""}</option>)}
                </NativeSelect>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Tip: <Link href="/billing?tab=services" className="text-foreground underline-offset-2 hover:underline">add your services</Link> to fill in the amount with one pick.
              </p>
            )}
            <div className="grid gap-1.5">
              <Label htmlFor="b-desc">For</Label>
              <Input id="b-desc" required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Coaching, January" maxLength={200} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="b-amount">Amount</Label>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">{symbol}</span>
                  <Input id="b-amount" required inputMode="decimal" className="pl-7" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} placeholder="150" />
                </div>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="b-repeat">Repeats</Label>
                <NativeSelect id="b-repeat" value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)}>
                  <option value="one_off">Just once</option>
                  <option value="week">Every week</option>
                  <option value="four_weeks">Every 4 weeks</option>
                  <option value="month">Every month</option>
                </NativeSelect>
              </div>
            </div>
            {method !== "stripe" || !repeating ? (
              <div className="grid gap-1.5">
                <Label htmlFor="b-due">{repeating ? "First payment due" : "Due (optional)"}</Label>
                <Input id="b-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
                {repeating ? <p className="text-xs text-muted-foreground">Today if you leave it empty. Each next payment is due one period after.</p> : null}
              </div>
            ) : null}
            <div className="grid gap-1.5">
              <Label htmlFor="b-method">How they pay</Label>
              <NativeSelect id="b-method" value={method} onChange={(e) => setPicked(e.target.value as Method)}>
                {repeating ? null : <option value="either" disabled={!stripeReady || !bank}>Card, Apple Pay or bank transfer: they choose{stripeReady && bank ? "" : ` (${stripeReady ? "add your bank details" : "connect Stripe"} first)`}</option>}
                <option value="stripe" disabled={!stripeReady}>{repeating ? "Card or Apple Pay, taken automatically" : "Card or Apple Pay only"}{stripeReady ? "" : " (connect Stripe first)"}</option>
                <option value="bank" disabled={!bank}>{repeating ? "Bank transfer, each time" : "Bank transfer only"}{bank ? "" : " (add your bank details first)"}</option>
                <option value="manual">Another way, like cash</option>
              </NativeSelect>
            </div>
            <DialogFooter className="mx-0 mt-1 mb-0 border-0 bg-transparent p-0">
              {page ? <Button type="button" variant="outline" className="md:hidden" onClick={() => setLooking(true)}><Eye /> Preview</Button> : null}
              <Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : null} {method === "manual" ? (repeating ? "Start subscription" : "Record request") : "Create link"}</Button>
            </DialogFooter>
          </form>
        )}
        {/* What the client gets, as it's filled in. As tall as the form beside it. */}
        <div className={cn("relative min-h-[460px]", (!looking || made) && "max-md:hidden")}>
          <div className="flex h-full flex-col gap-3 md:absolute md:inset-0 md:[zoom:0.86]">
            {page ? <PayPreview className="h-auto max-h-none min-h-0 max-w-none flex-1 shadow-none max-md:h-[60dvh] max-md:flex-none" request={page} /> : (
              <div className="grid flex-1 place-items-center rounded-2xl border border-dashed border-border px-8 text-center text-sm text-balance text-muted-foreground">There&apos;s no page to send for this one. Mark it paid yourself once you have the money.</div>
            )}
            <Button type="button" variant="outline" className="md:hidden" onClick={() => setLooking(false)}>Back to the details</Button>
          </div>
        </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
