import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, CheckCircle2, ExternalLink, Landmark } from "lucide-react"
import { PaymentMethods } from "@/components/billing/payment-methods"
import { BankDetailsCard } from "@/components/billing/bank-details"
import { BillingView, type Invoice } from "@/components/billing/billing-view"
import { ServicesList, type BillingService } from "@/components/billing/services-card"
import { SubscriptionsView, type Subscription } from "@/components/billing/subscriptions-view"
import { StatRow, StatTile } from "@/components/billing/stat-tile"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getScope } from "@/lib/dal"
import { formatDay, formatMoney, periodStarts } from "@/lib/format"
import type { BankDetails } from "@/lib/banks"
import { savedTheme } from "@/lib/profile-theme"
import type { PayPractice } from "@/lib/pay"
import { cardConfigured } from "@/lib/checkout"
import { env } from "@/lib/env"
import { payLink } from "@/lib/pay"
import { toReminder } from "@/lib/reminders"
import { stripeConfigured } from "@/lib/stripe"
import { issueDuePayments } from "@/lib/subscriptions"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Billing" }

/**
 * Billing's tabs: payments (every request and what's been paid: the everyday view), subscriptions
 * (clients paying every week, 4 weeks or month), the services the practice sells, and how clients
 * can pay (Stripe and bank transfer). Payment methods only show on Payments while they still need
 * setting up.
 */
const TABS = [
  { v: "payments", l: "Payments", href: "/billing" },
  { v: "subscriptions", l: "Subscriptions", href: "/billing?tab=subscriptions" },
  { v: "services", l: "Services", href: "/billing?tab=services" },
  { v: "methods", l: "Payment methods", href: "/billing?tab=methods" },
] as const
type Tab = (typeof TABS)[number]["v"]

export default function Page({ searchParams }: PageProps<"/billing">) {
  return (
    <Suspense fallback={<><PageHeader title="Billing" /><div className="grid gap-3 p-6"><Skeleton className="h-24 rounded-xl" /><Skeleton className="h-64 rounded-xl" /></div></>}>
      <Billing searchParams={searchParams} />
    </Suspense>
  )
}

async function Billing({ searchParams }: { searchParams: PageProps<"/billing">["searchParams"] }) {
  const sp = await searchParams
  // Coming back from Stripe goes to Payment methods, where its status is.
  const tab: Tab = sp.stripe ? "methods" : TABS.some((t) => t.v === sp.tab) ? (sp.tab as Tab) : "payments"
  const { supabase, wsId, workspace } = await getScope()
  const [{ data: services }, { data: acct }, { data: bankRow }] = await Promise.all([
    supabase.from("services").select("id, name, description, price_pence, billing_interval, published").eq("workspace_id", wsId).order("position"),
    supabase.from("stripe_accounts").select("account_id, charges_enabled, details_submitted").eq("workspace_id", wsId).maybeSingle(),
    supabase.from("bank_accounts").select("kind, account_name, sort_code, account_number, iban, bic, bank_id").eq("workspace_id", wsId).maybeSingle(),
  ])
  const bank: BankDetails | null = !bankRow ? null : bankRow.kind === "uk"
    ? { kind: "uk", account_name: bankRow.account_name, sort_code: bankRow.sort_code!, account_number: bankRow.account_number!, bank_id: bankRow.bank_id }
    : { kind: "iban", account_name: bankRow.account_name, iban: bankRow.iban!, bic: bankRow.bic, bank_id: bankRow.bank_id }
  const stripeReady = cardConfigured() && Boolean(acct?.charges_enabled)
  const owner = workspace.role === "owner"
  const practice: PayPractice = { practice: { name: workspace.name, logo_url: workspace.logo_url }, theme: savedTheme(workspace), note: workspace.payment_note ?? null }

  return (
    <>
      <PageHeader title="Billing" description="What you're paid, who's subscribed, what you sell and how clients pay you.">
        <nav className="flex gap-5 overflow-x-auto px-4 sm:px-6">
          {TABS.map((t) => (
            <Link key={t.v} href={t.href} className={cn("-mb-px border-b-2 py-2.5 text-sm font-medium whitespace-nowrap", tab === t.v ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
              {t.l}
            </Link>
          ))}
        </nav>
      </PageHeader>

      {tab === "services" ? (
        <ServicesList services={(services ?? []) as BillingService[]} currency={workspace.currency} />
      ) : tab === "subscriptions" ? (
        <Subscriptions services={services ?? []} stripeReady={stripeReady} bank={bank} practice={practice} />
      ) : tab === "methods" ? (
        <div className="px-4 py-5 sm:px-6 sm:py-6">
          <PaymentMethods practice={practice} currency={workspace.currency} card={stripeReady} bank={bank} owner={owner}>
            <Section title="Card payments" description="Clients pay by card or Apple Pay on a page Practice makes for each request.">
              <StripeCard stripeReady={stripeReady} hasAccount={Boolean(acct)} chargesEnabled={Boolean(acct?.charges_enabled)} notice={sp.stripe} />
            </Section>
            <Section title="Bank transfers" description="No fees. Clients see your details on the payment page, with a reference to use.">
              <BankDetailsCard details={bank} owner={owner} currency={workspace.currency} />
            </Section>
            <Section title="Other payments" description="Cash or anything else: request it as a manual payment and mark it paid when it arrives." />
          </PaymentMethods>
        </div>
      ) : (
        <Payments services={services ?? []} stripeReady={stripeReady} bank={bank} practice={practice} />
      )}
    </>
  )
}

type ServiceOption = { id: string; name: string; price_pence: number; billing_interval: string }

async function Payments({ services, stripeReady, bank, practice }: { services: ServiceOption[]; stripeReady: boolean; bank: BankDetails | null; practice: PayPractice }) {
  const { supabase, wsId, workspace } = await getScope()
  // Bank transfer and manual subscriptions' payments that have come due (the daily job does this too).
  await issueDuePayments(supabase, { workspaceId: wsId })
  const p = periodStarts(new Date(), workspace.timezone)
  const [{ data: invoices }, { data: clients }] = await Promise.all([
    supabase.from("invoices").select("*, clients(id, name, email, phone, preferred_contact, contact_handle)")
      .eq("workspace_id", wsId).order("created_at", { ascending: false }).limit(300),
    supabase.from("clients").select("id, name").eq("workspace_id", wsId).in("status", ["active", "paused", "lead"]).order("name"),
  ])
  const all = invoices ?? []
  const paidThisMonth = all.filter((i) => i.status === "paid" && i.paid_at && new Date(i.paid_at) >= p.month).reduce((t, i) => t + i.amount_pence, 0)
  const outstanding = all.filter((i) => ["open", "failed"].includes(i.status)).reduce((t, i) => t + i.amount_pence, 0)
  const failed = all.filter((i) => i.status === "failed").length

  const list: Invoice[] = all.map((i) => ({
    id: i.id, description: i.description, amount_pence: i.amount_pence, currency: i.currency, status: i.status, kind: i.kind, url: i.url, link: i.ways.length ? payLink(env.siteUrl, i.pay_token) : null, ways: i.ways, transferSent: Boolean(i.transfer_sent_at), reference: i.reference, repeats: Boolean(i.subscription_id),
    created: formatDay(i.created_at, workspace.timezone), due: i.due_on ? formatDay(i.due_on) : null,
    client: i.clients as Invoice["client"],
    reminder: toReminder(i, i.clients as Invoice["client"], { timeZone: workspace.timezone, siteUrl: env.siteUrl }),
  }))

  // Ways to get paid that aren't set up yet. Once they are, they only live under Payment methods.
  const todo = [
    !stripeReady && stripeConfigured() ? { key: "stripe", icon: <img src="/icons/stripe.png" alt="" className="size-8 rounded-md" />, title: "Take card payments with Stripe", detail: "Send payment links clients pay by card or Apple Pay. Practice takes no cut." } : null,
    !bank ? { key: "bank", icon: <span className="grid size-8 place-items-center rounded-md bg-muted text-muted-foreground"><Landmark className="size-4" /></span>, title: "Take bank transfers", detail: "Add your bank details and they show on your payment pages, with a reference to use." } : null,
  ].filter((x) => x !== null)

  return (
    <>
      <StatRow>
        <StatTile label="Paid this month" value={formatMoney(paidThisMonth, workspace.currency)} />
        <StatTile label="Outstanding" value={formatMoney(outstanding, workspace.currency)} />
        <StatTile label="Failed payments" value={String(failed)} warn={failed > 0} />
      </StatRow>

      <BillingView invoices={list} clients={clients ?? []} services={services} currency={workspace.currency} stripeReady={stripeReady} bank={bank} practice={practice}
        notice={todo.length ? (
          <div className="px-4 pb-4 sm:px-6">
            <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-muted/40">
              {todo.map((t) => (
                <li key={t.key} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  {t.icon}
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="font-medium">{t.title}</div>
                    <div className="text-muted-foreground">{t.detail}</div>
                  </div>
                  <Button size="sm" variant="outline" asChild><Link href="/billing?tab=methods">Set up <ArrowRight /></Link></Button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      />
    </>
  )
}

async function Subscriptions({ services, stripeReady, bank, practice }: { services: ServiceOption[]; stripeReady: boolean; bank: BankDetails | null; practice: PayPractice }) {
  const { supabase, wsId, workspace } = await getScope()
  await issueDuePayments(supabase, { workspaceId: wsId })
  const [{ data: subs }, { data: clients }] = await Promise.all([
    supabase.from("subscriptions").select("id, description, amount_pence, currency, billing_interval, method, status, next_due_on, started_on, clients(id, name)")
      .eq("workspace_id", wsId).order("created_at", { ascending: false }),
    supabase.from("clients").select("id, name").eq("workspace_id", wsId).in("status", ["active", "paused", "lead"]).order("name"),
  ])
  const list: Subscription[] = (subs ?? []).map((s) => ({
    id: s.id, description: s.description, amount_pence: s.amount_pence, currency: s.currency,
    interval: s.billing_interval as Subscription["interval"], method: s.method as Subscription["method"], status: s.status as Subscription["status"],
    next: s.next_due_on ? formatDay(s.next_due_on) : null, started: formatDay(s.started_on),
    client: s.clients as Subscription["client"],
  }))
  return <SubscriptionsView subscriptions={list} clients={clients ?? []} services={services} currency={workspace.currency} stripeReady={stripeReady} bank={bank} practice={practice} />
}

function Section({ title, description, children }: { title: string; description: string; children?: React.ReactNode }) {
  return (
    <section className="grid gap-2.5">
      <div>
        <h2 className="text-sm font-medium">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  )
}

function StripeCard({ stripeReady, hasAccount, chargesEnabled, notice }: { stripeReady: boolean; hasAccount: boolean; chargesEnabled: boolean; notice?: string | string[] }) {
  if (stripeReady) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-hairline px-4 py-3 text-sm">
        <img src="/icons/stripe.png" alt="" className="size-8 rounded-md" />
        <div className="min-w-48 flex-1">
          <div className="flex items-center gap-1.5 font-medium"><CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" /> Stripe is connected</div>
          <div className="text-muted-foreground">Payments go straight to your own Stripe account.</div>
        </div>
        <Button size="sm" variant="outline" asChild><a href="https://dashboard.stripe.com" target="_blank" rel="noreferrer">Stripe dashboard <ExternalLink /></a></Button>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-hairline px-4 py-3">
      <img src="/icons/stripe.png" alt="" className="size-8 rounded-md" />
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-medium">{hasAccount && !chargesEnabled ? "Finish setting up Stripe" : "Connect Stripe"}</div>
        <div className="text-muted-foreground">
          {!stripeConfigured() || notice === "unavailable"
            ? "Stripe payments aren't switched on for Practice yet. You can still take bank transfers and record other payments."
            : notice === "owner" ? "Only the practice owner can connect Stripe."
            : "Money goes straight to your own Stripe account; Practice takes no cut."}
        </div>
      </div>
      {stripeConfigured() ? <Button size="sm" asChild><Link href="/api/stripe/connect" prefetch={false}>{hasAccount ? "Continue setup" : "Connect Stripe"}</Link></Button> : null}
    </div>
  )
}

