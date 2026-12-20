"use client"

import Link from "next/link"
import { useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Check, Copy, Loader2, MoreHorizontal, Plus, Receipt, SearchX, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { createPaymentRequest, deleteInvoice, setInvoiceStatus } from "@/app/(app)/billing/actions"
import { contactHref } from "@/lib/clients"
import { ContactIcon } from "@/components/clients/contact-icon"
import { bankDetailsLines, type BankDetails } from "@/lib/banks"
import { formatMoney } from "@/lib/format"
import { cn } from "@/lib/utils"
import { EmptyState } from "@/components/empty-state"

export type Invoice = {
  id: string; description: string; amount_pence: number; currency: string; status: string; kind: string
  url: string | null; reference: string | null; created: string; due: string | null
  /** One payment of a subscription. */
  repeats: boolean
  client: { id: string; name: string; email: string | null; phone: string | null; preferred_contact: string | null; contact_handle: string | null } | null
}
export type Client = { id: string; name: string }
export type Service = { id: string; name: string; price_pence: number; billing_interval: string }
type Repeat = "one_off" | "week" | "four_weeks" | "month"

/** The message that sends a client the bank details for a transfer, with the request's reference. */
function transferMessage({ bank, practice, firstName, description, amount, reference }: {
  bank: BankDetails; practice: string; firstName: string | null; description: string; amount: string; reference: string | null
}) {
  return [
    `Hi${firstName ? ` ${firstName}` : ""}, here are the details to pay ${practice} ${amount} for ${description} by bank transfer:`,
    "",
    ...bankDetailsLines(bank, reference ?? undefined),
    "",
    reference ? "Please use the reference so I can match your payment. Thanks!" : "Thanks!",
  ].join("\n")
}

const KIND_LABEL: Record<string, string> = { manual: "Manual", bank_transfer: "Bank transfer", payment_link: "Stripe link", invoice: "Invoice" }

const STATUS: Record<string, { label: string; className: string }> = {
  open: { label: "Unpaid", className: "bg-amber-50 text-amber-800" },
  paid: { label: "Paid", className: "bg-emerald-50 text-emerald-800" },
  failed: { label: "Failed", className: "bg-red-50 text-red-700" },
  void: { label: "Void", className: "bg-muted text-muted-foreground" },
  draft: { label: "Draft", className: "bg-muted text-muted-foreground" },
}

export function BillingView({ invoices, clients, services, currency, stripeReady, bank, practice, notice }: {
  invoices: Invoice[]; clients: Client[]; services: Service[]; currency: string; stripeReady: boolean; bank: BankDetails | null; practice: string
  /** Shown under the toolbar, above the list: ways to get paid still to set up. */
  notice?: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [filter, setFilter] = useState("all")
  const [creating, setCreating] = useState(params.get("new") === "1")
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
            const s = STATUS[i.status] ?? STATUS.open
            const firstName = i.client?.name.split(" ")[0] ?? null
            const message = i.url ? `Hi ${firstName ?? ""}, here's the link for ${i.description}: ${i.url}`
              : i.kind === "bank_transfer" && bank ? transferMessage({ bank, practice, firstName, description: i.description, amount: formatMoney(i.amount_pence, i.currency), reference: i.reference })
              : null
            const wa = i.client && message ? contactHref("whatsapp", i.client.preferred_contact === "whatsapp" ? i.client.contact_handle : i.client.phone, null, i.client.phone) : null
            return (
              <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-6">
                <div className="min-w-48 flex-1">
                  <div className="font-medium">{i.description}</div>
                  <div className="text-sm text-muted-foreground">
                    {[i.client?.name ?? "No client", i.created, i.due ? `due ${i.due}` : null, KIND_LABEL[i.kind] ?? "Manual", i.repeats ? "Subscription" : null, i.reference ? `ref ${i.reference}` : null].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <span className="font-medium tabular-nums">{formatMoney(i.amount_pence, i.currency)}</span>
                <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", s.className)}>{s.label}</span>
                <div className="flex items-center gap-1">
                  {i.url && i.status === "open" ? (
                    <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(i.url!); toast.success("Link copied") }}><Copy /> Copy link</Button>
                  ) : !i.url && message && i.status === "open" ? (
                    <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(message); toast.success("Bank details copied") }}><Copy /> Copy details</Button>
                  ) : null}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="Options"><MoreHorizontal /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {wa && message && i.status === "open" ? (
                        <DropdownMenuItem asChild><a href={`${wa}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer"><ContactIcon method="whatsapp" /> Send on WhatsApp</a></DropdownMenuItem>
                      ) : null}
                      {i.client?.email && message && i.status === "open" ? (
                        <DropdownMenuItem asChild><a href={`mailto:${i.client.email}?subject=${encodeURIComponent(i.description)}&body=${encodeURIComponent(message)}`}><ContactIcon method="email" /> Send by email</a></DropdownMenuItem>
                      ) : null}
                      {i.status !== "paid" ? <DropdownMenuItem onSelect={() => start(async () => { await setInvoiceStatus(i.id, "paid"); toast.success("Marked as paid") })}><Check /> Mark as paid</DropdownMenuItem> : null}
                      {i.status === "paid" ? <DropdownMenuItem onSelect={() => start(async () => { await setInvoiceStatus(i.id, "open"); toast.success("Marked as unpaid") })}>Mark as unpaid</DropdownMenuItem> : null}
                      {i.status !== "void" ? <DropdownMenuItem onSelect={() => { if (confirm("Void this request? A Stripe link stops working.")) start(async () => { await setInvoiceStatus(i.id, "void"); toast.success("Voided") }) }}>Void</DropdownMenuItem> : null}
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

      {creating ? <RequestDialog clients={clients} services={services} currency={currency} stripeReady={stripeReady} bank={bank} practice={practice} defaultClient={params.get("client")} onClose={close} /> : null}
    </div>
  )
}

/**
 * Requests a payment, once or repeating (a subscription). Billing's Payments tab opens it as a one-off;
 * Subscriptions opens it repeating monthly.
 */
export function RequestDialog({ clients, services, currency, stripeReady, bank, practice, defaultClient, defaultRepeat = "one_off", onClose }: {
  clients: Client[]; services: Service[]; currency: string; stripeReady: boolean; bank: BankDetails | null; practice: string; defaultClient: string | null
  defaultRepeat?: Repeat; onClose: () => void
}) {
  const [repeat, setRepeat] = useState<Repeat>(defaultRepeat)
  const repeating = repeat !== "one_off"
  const [client, setClient] = useState(defaultClient ?? "")
  const [service, setService] = useState("")
  const [description, setDescription] = useState("")
  const [amount, setAmount] = useState("")
  const [due, setDue] = useState("")
  const [method, setMethod] = useState<"stripe" | "bank" | "manual">(stripeReady ? "stripe" : bank ? "bank" : "manual")
  const [link, setLink] = useState<string | null>(null)
  // A bank transfer request's message, with the bank details and reference, once it's made.
  const [details, setDetails] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const symbol = currency === "GBP" ? "£" : currency === "EUR" ? "€" : "$"

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{link ? "Payment link ready" : details ? "Bank details ready" : repeating ? "Start a subscription" : "Request a payment"}</DialogTitle>
          <DialogDescription>
            {link && repeating ? "Send this to your client. When they pay, the subscription starts and Stripe takes each payment after that."
              : details && repeating ? "Send this for the first payment. Practice adds each next payment to Billing on its due date, with a new reference."
              : repeating && method === "stripe" ? "Practice creates a Stripe payment link. Once your client pays, Stripe takes each payment after that, straight to your Stripe account."
              : repeating && method === "bank" ? "Your client pays each time by bank transfer. Practice adds each payment to Billing on its due date, with bank details to send."
              : repeating && method === "manual" ? "Practice adds each payment to Billing on its due date, for you to collect and mark paid."
              : link ? "Send this to your client. It's marked paid automatically when they pay."
              : details ? "Send this to your client, or later from the request's menu. Mark it paid when the money arrives."
              : method === "stripe" ? "Practice creates a Stripe payment link. Money goes straight to your Stripe account."
              : method === "bank" ? "Practice writes your client a message with your bank details and a reference to pay with."
              : "Record a payment you collect another way, like cash."}
          </DialogDescription>
        </DialogHeader>
        {details ? (
          <div className="grid gap-3">
            <Textarea readOnly value={details} rows={9} className="text-sm" onFocus={(e) => e.target.select()} />
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>Done</Button>
              <Button onClick={() => { navigator.clipboard.writeText(details); toast.success("Bank details copied") }}><Copy /> Copy message</Button>
            </DialogFooter>
          </div>
        ) : link ? (
          <div className="grid gap-3">
            <Input readOnly value={link} onFocus={(e) => e.target.select()} />
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>Done</Button>
              <Button onClick={() => { navigator.clipboard.writeText(link); toast.success("Link copied") }}><Copy /> Copy link</Button>
            </DialogFooter>
          </div>
        ) : (
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              start(async () => {
                const res = await createPaymentRequest({
                  client_id: client || null, service_id: service || null, description,
                  amount_pence: Math.round((Number.parseFloat(amount) || 0) * 100), due_on: due || null, method, repeat,
                })
                if (res.error) toast.error(res.error)
                else if (res.url) setLink(res.url)
                else if (method === "bank" && bank) {
                  const firstName = clients.find((c) => c.id === client)?.name.split(" ")[0] ?? null
                  setDetails(transferMessage({ bank, practice, firstName, description, amount: formatMoney(Math.round((Number.parseFloat(amount) || 0) * 100), currency), reference: res.reference ?? null }))
                }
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
              <NativeSelect id="b-method" value={method} onChange={(e) => setMethod(e.target.value as "stripe" | "bank" | "manual")}>
                <option value="stripe" disabled={!stripeReady}>Stripe payment link{stripeReady ? "" : " (connect Stripe first)"}</option>
                <option value="bank" disabled={!bank}>Bank transfer{bank ? "" : " (add your bank details first)"}</option>
                <option value="manual">Another way, like cash</option>
              </NativeSelect>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : null} {repeating ? (method === "stripe" ? "Create subscription link" : "Start subscription") : method === "stripe" ? "Create link" : method === "bank" ? "Create request" : "Record request"}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
