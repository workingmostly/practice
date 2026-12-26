import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, Download } from "lucide-react"
import { AppIcon, ClientAvatar } from "@/components/clients/client-avatar"
import { PageBody, PageHeader } from "@/components/page-header"
import { WaiverSettings } from "@/components/waivers/waiver-settings"
import { AddSeatsButton } from "@/components/plan/plan-buttons"
import { PlanPage } from "@/components/plan/plan-page"
import { ProBadge } from "@/components/plan/pro-badge"
import { BusinessForm } from "@/components/settings/business-form"
import { PracticeImage } from "@/components/settings/practice-image"
import { DeleteAccount, DisconnectButton } from "@/components/settings/danger-zone"
import { McpSetup } from "@/components/settings/mcp-setup"
import { NotificationChoices, ThisDevice } from "@/components/notifications/notification-settings"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { nutritionAppsFor, trainingAppsFor, isSoon } from "@/lib/clients"
import { getScope, getUser } from "@/lib/dal"
import { getPlan } from "@/lib/data/plan"
import { stripeConfigured } from "@/lib/stripe"
import { googleConfigured } from "@/lib/google"
import { GoogleResult } from "@/components/integrations/google-result"
import { env } from "@/lib/env"
import { formatDay } from "@/lib/format"
import { cn } from "@/lib/utils"
import { toSettings } from "@/lib/notifications"
import { hasDevices, pushConfigured } from "@/lib/notify"
import { toOffers, type Offers } from "@/lib/offers"
import { savedTheme } from "@/lib/profile-theme"
import { defaultWaiver, type Question } from "@/lib/waivers"

export const metadata: Metadata = { title: "Settings" }

/** Settings in seven tabs, so each is short: the practice itself, what to be told about, the waiver clients sign, what it pays for Practice, apps it's connected to, AI assistants, and data. */
const TABS = [
  { v: "general", l: "General" },
  { v: "notifications", l: "Notifications" },
  { v: "waiver", l: "Waiver" },
  { v: "subscription", l: "Subscription" },
  { v: "connections", l: "Connections" },
  { v: "ai", l: "AI assistants" },
  { v: "data", l: "Data and account" },
] as const
type Tab = (typeof TABS)[number]["v"]

export default function Page({ searchParams }: PageProps<"/settings">) {
  return (
    <Suspense fallback={<><PageHeader title="Settings" /><PageBody className="max-w-3xl"><Skeleton className="h-64 rounded-xl" /></PageBody></>}>
      <Settings searchParams={searchParams} />
    </Suspense>
  )
}

async function Settings({ searchParams }: { searchParams: PageProps<"/settings">["searchParams"] }) {
  const t = (await searchParams).tab
  const tab: Tab = TABS.some((x) => x.v === t) ? (t as Tab) : "general"
  return (
    <>
      <PageHeader title="Settings">
        <nav className="flex gap-5 overflow-x-auto px-4 sm:px-6">
          {TABS.map((x) => (
            <Link
              key={x.v}
              href={x.v === "general" ? "/settings" : `/settings?tab=${x.v}`}
              aria-current={tab === x.v ? "page" : undefined}
              className={cn("-mb-px border-b-2 py-2.5 text-sm font-medium whitespace-nowrap", tab === x.v ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
            >
              {x.l}
            </Link>
          ))}
        </nav>
      </PageHeader>
      <PageBody className="max-w-3xl">
        <Suspense key={tab} fallback={<div className="grid gap-6"><Skeleton className="h-64 rounded-xl" /><Skeleton className="h-40 rounded-xl" /></div>}>
          {tab === "general" ? <General /> : tab === "notifications" ? <Notifications /> : tab === "waiver" ? <Waiver /> : tab === "subscription" ? <PlanPage /> : tab === "connections" ? <Connections /> : tab === "ai" ? <AiAssistants /> : <DataAndAccount />}
        </Suspense>
      </PageBody>
    </>
  )
}

type Connection = { provider: string; label: string; icon: string; detail: string }

/** Accounts the practice itself connects. The apps clients train and log food in are managed in Apps. */
const CONNECTIONS: Connection[] = [
  { provider: "google", label: "Google Calendar", icon: "/icons/googlecalendar.png", detail: "Two-way sync with your Google Calendar, and Meet links on check-ins." },
  { provider: "stripe", label: "Stripe", icon: "/icons/stripe.png", detail: "Card payments through payment links. Money goes straight to your Stripe account." },
  { provider: "calendly", label: "Calendly", icon: "/icons/calendly.png", detail: "Sessions booked through Calendly show up in your calendar." },
  { provider: "typeform", label: "Typeform", icon: "/icons/typeform.png", detail: "Form responses arrive in your Inbox." },
]

/** The practice and the people in it. */
async function General() {
  const [{ supabase, wsId, workspace }, user] = await Promise.all([getScope(), getUser()])
  const owner = workspace.role === "owner"
  const { data: members } = await supabase.from("workspace_members").select("user_id, role, created_at").eq("workspace_id", wsId).order("created_at")
  const ids = (members ?? []).map((m) => m.user_id)
  const { data: profiles } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] }
  const nameOf = new Map((profiles ?? []).map((p) => [p.id, p.full_name]))
  return (
    <div className="grid gap-10">
      <Section id="practice" title="Practice">
        <PracticeImage owner={owner} name={workspace.name} url={workspace.logo_url} />
        <div className="h-px bg-hairline" />
        <BusinessForm owner={owner} initial={{ name: workspace.name, handle: workspace.handle, timezone: workspace.timezone, currency: workspace.currency, coaches: toOffers(workspace.coaches) }} />
      </Section>

      <Section id="members" title="People" description="Inviting a team is coming later. For now each practice has one owner.">
        <ul className="divide-y divide-hairline rounded-xl border border-hairline">
          {(members ?? []).map((m) => {
            const me = m.user_id === user.id
            const name = (me ? user.name : null) ?? nameOf.get(m.user_id) ?? (me ? user.email : null) ?? "Member"
            return (
              <li key={m.user_id} className="flex items-center gap-3 px-4 py-3">
                <ClientAvatar coach name={name} />
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{name}{me ? <span className="text-muted-foreground"> (you)</span> : null}</div>
                  {me && user.email ? <div className="text-sm text-muted-foreground">{user.email}</div> : null}
                </div>
                <span className="text-sm text-muted-foreground capitalize">{m.role}</span>
              </li>
            )
          })}
        </ul>
      </Section>
    </div>
  )
}

/** What the coach is told about, and turning it on where they are now. */
async function Notifications() {
  const [{ supabase }, user] = await Promise.all([getScope(), getUser()])
  const [{ data }, devices] = await Promise.all([supabase.from("notification_settings").select("email, push").eq("user_id", user.id).maybeSingle(), hasDevices(user.id)])
  return (
    <Section id="notifications" title="Notifications" description={`Emails go to ${user.email ?? "the address you sign in with"}.`}>
      {pushConfigured() ? <ThisDevice publicKey={process.env.VAPID_PUBLIC_KEY!} userId={user.id} /> : null}
      <NotificationChoices initial={toSettings(data)} devices={pushConfigured() ? devices : undefined} />
    </Section>
  )
}

/** What clients sign before they start. Ours to begin with, until the coach saves it as their own. */
async function Waiver() {
  const { supabase, wsId, workspace } = await getScope()
  const { data, error } = await supabase.from("waivers").select("*").eq("workspace_id", wsId).maybeSingle()
  // Not the starting wording, or saving it would replace their own.
  if (error) throw new Error("Couldn't load the waiver")
  const initial = data
    ? { agreement: data.agreement, questions: data.questions as unknown as Question[], draw: data.draw_signature ?? false }
    : { ...defaultWaiver(toOffers(workspace.coaches)), draw: false }
  return (
    <Section id="waiver" title="Waiver" description="What clients answer and sign before they start. They each get a private link, on their profile under Clients.">
      <WaiverSettings practice={workspace.name} logo={workspace.logo_url} theme={savedTheme(workspace)} initial={initial} live={Boolean(data)} owner={workspace.role === "owner"} />
    </Section>
  )
}

/** The accounts the practice is connected to, grouped by what they're for. */
async function Connections() {
  const { supabase, wsId, workspace } = await getScope()
  const owner = workspace.role === "owner"
  const [{ data: integrations }, { data: stripeAcct }] = await Promise.all([
    supabase.from("integrations").select("provider, status, account_label, last_error").eq("workspace_id", wsId),
    supabase.from("stripe_accounts").select("charges_enabled").eq("workspace_id", wsId).maybeSingle(),
  ])
  return (
    <div className="grid gap-10">
      <GoogleResult />
      <Section id="business" title="Business" description="Your calendar, payments and enquiries.">
        <ul className="divide-y divide-hairline rounded-xl border border-hairline">
          {CONNECTIONS.map((c) => {
            const row = integrations?.find((i) => i.provider === c.provider)
            const connected = c.provider === "stripe" ? Boolean(stripeAcct?.charges_enabled) : row?.status === "connected"
            return (
              <li key={c.provider} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <AppIcon src={c.icon} label="" className="size-8 rounded-md" />
                <div className="min-w-48 flex-1">
                  <div className="flex items-center gap-2 font-medium">
                    {c.label}
                    <StatusBadge on={connected}>{connected ? `Connected${row?.account_label ? ` · ${row.account_label}` : ""}` : "Not connected"}</StatusBadge>
                  </div>
                  <div className="text-sm text-muted-foreground">{row?.last_error ?? c.detail}</div>
                </div>
                {c.provider === "stripe" ? (
                  <Button size="sm" variant="outline" asChild><Link href={connected ? "/billing" : "/billing?tab=methods"}>{connected ? "Billing" : stripeConfigured() ? "Connect" : "Details"}</Link></Button>
                ) : connected && owner ? (
                  <DisconnectButton provider={c.provider} label={c.label} />
                ) : c.provider === "google" && owner && googleConfigured() ? (
                  <Button size="sm" variant="outline" asChild><a href="/api/google/connect?next=%2Fsettings%3Ftab%3Dconnections">Connect</a></Button>
                ) : (
                  <Button size="sm" variant="outline" disabled>Coming soon</Button>
                )}
              </li>
            )
          })}
        </ul>
      </Section>
      <Section id="coaching" title="Training and nutrition" description="The apps your clients train and log food in.">
        <ClientApps offers={toOffers(workspace.coaches)} />
      </Section>
    </div>
  )
}

/** Every app clients can use, on one card: they're looked after in Apps, not here. */
function ClientApps({ offers }: { offers: Offers }) {
  const apps = [...trainingAppsFor(offers), ...nutritionAppsFor(offers)].filter((a) => a.icon)
  const ready = apps.filter((a) => !isSoon(a)).map((a) => a.label)
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-xl border border-hairline p-4">
      <div className="min-w-60 flex-1">
        <ul className="flex flex-wrap gap-2">
          {apps.map((a) => <li key={a.value}><AppIcon src={a.icon} label={a.label} className="size-8 rounded-md" /></li>)}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">
          {ready.length ? `${ready.join(" and ")} works now, and the rest are coming soon.` : "These are coming soon. Until then, clients can log their food in Practice."}
        </p>
      </div>
      <Button size="sm" variant="outline" asChild><Link href="/apps">Manage in Apps <ArrowRight /></Link></Button>
    </div>
  )
}

/** ChatGPT, Claude and other AI apps, over MCP. */
async function AiAssistants() {
  const [{ supabase, workspace }, plan] = await Promise.all([getScope(), getPlan()])
  // AI apps the coach has approved. Errors (for example the OAuth server switched off) mean none.
  const grants = await supabase.auth.oauth.listGrants().then((r) => r.data ?? [], () => [])
  const aiApps = grants.map((g) => ({ id: g.client.id, name: g.client.name || "AI app", since: formatDay(g.granted_at, workspace.timezone) }))
  return (
    <Section id="mcp" title="Connect to ChatGPT or Claude">
      <McpSetup url={`${env.siteUrl}/api/mcp`} apps={aiApps} upgrade={plan.live ? null : <><ProBadge />{plan.owner ? <AddSeatsButton plan={plan} /> : null}</>} />
    </Section>
  )
}

/** Take everything with you, or delete it. */
async function DataAndAccount() {
  const { workspace } = await getScope()
  return (
    <div className="grid gap-10">
      <Section id="data" title="Your data" description="Download everything in your practice as a JSON file: clients, plans, check-ins, messages and payments.">
        <div><Button variant="outline" asChild><a href="/api/export" download><Download /> Export data</a></Button></div>
      </Section>
      {workspace.role === "owner" ? (
        <Section id="delete" title="Delete practice" description="Permanently delete your practice, its data and your account.">
          <div><DeleteAccount handle={workspace.handle} /></div>
        </Section>
      ) : null}
    </div>
  )
}

function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="grid scroll-mt-20 gap-4">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {description ? <p className="mt-0.5 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  )
}
