import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { CheckCircle2, ExternalLink } from "lucide-react"
import { BankDetailsCard } from "@/components/billing/bank-details"
import { BillingView, type Invoice } from "@/components/billing/billing-view"
import { ServicesCard, type BillingService } from "@/components/billing/services-card"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getScope } from "@/lib/dal"
import { formatDay, formatMoney, periodStarts } from "@/lib/format"
import type { BankDetails } from "@/lib/banks"
import { stripeConfigured } from "@/lib/stripe"

export const metadata: Metadata = { title: "Billing" }

export default function Page({ searchParams }: PageProps<"/billing">) {
  return (
    <>
      <PageHeader title="Billing" />
      <Suspense fallback={<div className="grid gap-3 p-6"><Skeleton className="h-24 rounded-xl" /><Skeleton className="h-64 rounded-xl" /></div>}>
        <Billing searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function Billing({ searchParams }: { searchParams: PageProps<"/billing">["searchParams"] }) {
  const sp = await searchParams
  const { supabase, wsId, workspace } = await getScope()
  const p = periodStarts(new Date(), workspace.timezone)
  const [{ data: invoices }, { data: clients }, { data: services }, { data: acct }, { data: bankRow }] = await Promise.all([
    supabase.from("invoices").select("id, description, amount_pence, currency, status, kind, url, reference, created_at, due_on, paid_at, clients(id, name, email, phone, preferred_contact, contact_handle)")
      .eq("workspace_id", wsId).order("created_at", { ascending: false }).limit(300),
    supabase.from("clients").select("id, name").eq("workspace_id", wsId).in("status", ["active", "paused", "lead"]).order("name"),
    supabase.from("services").select("id, name, description, price_pence, billing_interval, published").eq("workspace_id", wsId).order("position"),
    supabase.from("stripe_accounts").select("account_id, charges_enabled, details_submitted").eq("workspace_id", wsId).maybeSingle(),
    supabase.from("bank_accounts").select("kind, account_name, sort_code, account_number, iban, bic, bank_id").eq("workspace_id", wsId).maybeSingle(),
  ])
  const bank: BankDetails | null = !bankRow ? null : bankRow.kind === "uk"
    ? { kind: "uk", account_name: bankRow.account_name, sort_code: bankRow.sort_code!, account_number: bankRow.account_number!, bank_id: bankRow.bank_id }
    : { kind: "iban", account_name: bankRow.account_name, iban: bankRow.iban!, bic: bankRow.bic, bank_id: bankRow.bank_id }
  const all = invoices ?? []
  const paidThisMonth = all.filter((i) => i.status === "paid" && i.paid_at && new Date(i.paid_at) >= p.month).reduce((t, i) => t + i.amount_pence, 0)
  const outstanding = all.filter((i) => ["open", "failed"].includes(i.status)).reduce((t, i) => t + i.amount_pence, 0)
  const failed = all.filter((i) => i.status === "failed").length
  const stripeReady = stripeConfigured() && Boolean(acct?.charges_enabled)

  const list: Invoice[] = all.map((i) => ({
    id: i.id, description: i.description, amount_pence: i.amount_pence, currency: i.currency, status: i.status, kind: i.kind, url: i.url, reference: i.reference,
    created: formatDay(i.created_at, workspace.timezone), due: i.due_on ? formatDay(i.due_on) : null,
    client: i.clients as Invoice["client"],
  }))

  return (
    <>
      <div className="grid gap-3 px-4 pt-5 sm:grid-cols-3 sm:px-6">
        <Stat label="Paid this month" value={formatMoney(paidThisMonth, workspace.currency)} />
        <Stat label="Outstanding" value={formatMoney(outstanding, workspace.currency)} />
        <Stat label="Failed payments" value={String(failed)} warn={failed > 0} />
      </div>

      <div className="px-4 pt-4 sm:px-6">
        {stripeReady ? (
          <div className="flex items-center gap-2 rounded-xl border border-hairline px-4 py-3 text-sm">
            <CheckCircle2 className="size-4 text-emerald-600" /> Stripe is connected. Payments go straight to your Stripe account.
            <a href="https://dashboard.stripe.com" target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">Stripe dashboard <ExternalLink className="size-3" /></a>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-hairline bg-muted/40 px-4 py-3">
            <img src="/icons/stripe.png" alt="" className="size-8 rounded-md" />
            <div className="min-w-0 flex-1 text-sm">
              <div className="font-medium">{acct && !acct.charges_enabled ? "Finish setting up Stripe" : "Take card payments with Stripe"}</div>
              <div className="text-muted-foreground">
                {!stripeConfigured() || sp.stripe === "unavailable"
                  ? "Stripe payments aren't switched on for Practice yet. You can still record payments you collect another way."
                  : sp.stripe === "owner" ? "Only the practice owner can connect Stripe."
                  : "Clients pay by card or Apple Pay through a link. Money goes straight to your own Stripe account; Practice takes no cut."}
              </div>
            </div>
            {stripeConfigured() ? <Button size="sm" asChild><Link href="/api/stripe/connect" prefetch={false}>{acct ? "Continue setup" : "Connect Stripe"}</Link></Button> : null}
          </div>
        )}
      </div>

      <div className="px-4 pt-3 sm:px-6">
        <BankDetailsCard details={bank} owner={workspace.role === "owner"} currency={workspace.currency} />
      </div>

      <div className="px-4 pt-3 sm:px-6">
        <ServicesCard services={(services ?? []) as BillingService[]} currency={workspace.currency} />
      </div>

      <div className="pt-2">
        <BillingView invoices={list} clients={clients ?? []} services={services ?? []} currency={workspace.currency} stripeReady={stripeReady} bank={bank} practice={workspace.name} />
      </div>
    </>
  )
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border border-hairline px-4 py-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={warn ? "mt-1 text-xl font-semibold text-destructive" : "mt-1 text-xl font-semibold tabular-nums"}>{value}</div>
    </div>
  )
}
