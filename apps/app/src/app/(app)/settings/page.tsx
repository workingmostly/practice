import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { Download } from "lucide-react"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { PageBody, PageHeader } from "@/components/page-header"
import { BusinessForm } from "@/components/settings/business-form"
import { PracticeImage } from "@/components/settings/practice-image"
import { DeleteAccount, DisconnectButton } from "@/components/settings/danger-zone"
import { McpSetup } from "@/components/settings/mcp-setup"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getScope, getUser } from "@/lib/dal"
import { stripeConfigured } from "@/lib/stripe"
import { googleConfigured } from "@/lib/google"
import { GoogleResult } from "@/components/integrations/google-result"
import { env } from "@/lib/env"
import { formatDay } from "@/lib/format"
import { toOffers } from "@/lib/offers"

export const metadata: Metadata = { title: "Settings" }

export default function Page() {
  return (
    <>
      <PageHeader title="Settings" />
      <PageBody className="max-w-3xl">
        <Suspense fallback={<div className="grid gap-6"><Skeleton className="h-64 rounded-xl" /><Skeleton className="h-40 rounded-xl" /></div>}>
          <Settings />
        </Suspense>
      </PageBody>
    </>
  )
}

const CONNECTIONS: { provider: string; label: string; icon: string; detail: string }[] = [
  { provider: "google", label: "Google", icon: "/icons/google.svg", detail: "Calendar sync with Meet links, Meet transcripts, and Gmail and Google Forms in your Inbox." },
  { provider: "stripe", label: "Stripe", icon: "/icons/stripe.png", detail: "Card payments through payment links. Money goes straight to your Stripe account." },
  { provider: "typeform", label: "Typeform", icon: "", detail: "Form responses arrive in your Inbox." },
  { provider: "hevy", label: "Hevy", icon: "/icons/hevy.png", detail: "Send training plans to clients' Hevy apps and see their workouts." },
]

async function Settings() {
  const [{ supabase, wsId, workspace }, user] = await Promise.all([getScope(), getUser()])
  const owner = workspace.role === "owner"
  const [{ data: members }, { data: integrations }, { data: stripeAcct }] = await Promise.all([
    supabase.from("workspace_members").select("user_id, role, created_at").eq("workspace_id", wsId).order("created_at"),
    supabase.from("integrations").select("provider, status, account_label, last_error").eq("workspace_id", wsId),
    supabase.from("stripe_accounts").select("charges_enabled").eq("workspace_id", wsId).maybeSingle(),
  ])
  // AI apps the coach has approved. Errors (for example the OAuth server switched off) mean none.
  const grants = await supabase.auth.oauth.listGrants().then((r) => r.data ?? [], () => [])
  const aiApps = grants.map((g) => ({ id: g.client.id, name: g.client.name || "AI app", since: formatDay(g.granted_at, workspace.timezone) }))
  const ids = (members ?? []).map((m) => m.user_id)
  const { data: profiles } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] }
  const nameOf = new Map((profiles ?? []).map((p) => [p.id, p.full_name]))

  return (
    <div className="grid gap-10">
      <Section id="practice" title="Practice">
        <PracticeImage owner={owner} name={workspace.name} url={workspace.logo_url} />
        <div className="h-px bg-hairline" />
        <BusinessForm owner={owner} initial={{ name: workspace.name, handle: workspace.handle, timezone: workspace.timezone, currency: workspace.currency, offers: toOffers(workspace.offers) }} />
      </Section>

      <Section id="members" title="People" description="Inviting a team is coming later. For now each practice has one owner.">
        <ul className="divide-y divide-hairline rounded-xl border border-hairline">
          {(members ?? []).map((m) => {
            const me = m.user_id === user.id
            const name = (me ? user.name : null) ?? nameOf.get(m.user_id) ?? (me ? user.email : null) ?? "Member"
            return (
              <li key={m.user_id} className="flex items-center gap-3 px-4 py-3">
                <ClientAvatar name={name} />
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

      <Section id="connections" title="Connections">
        <GoogleResult />
        <ul className="divide-y divide-hairline rounded-xl border border-hairline">
          {CONNECTIONS.map((c) => {
            const row = integrations?.find((i) => i.provider === c.provider)
            const connected = c.provider === "stripe" ? Boolean(stripeAcct?.charges_enabled) : row?.status === "connected"
            return (
              <li key={c.provider} className="flex flex-wrap items-center gap-3 px-4 py-3">
                {c.icon ? <img src={c.icon} alt="" className="size-8 rounded-md" /> : <div className="grid size-8 place-items-center rounded-md bg-foreground text-xs font-semibold text-background">T</div>}
                <div className="min-w-48 flex-1">
                  <div className="flex items-center gap-2 font-medium">
                    {c.label}
                    <span className={connected ? "rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-normal text-emerald-800" : "rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground"}>
                      {connected ? `Connected${row?.account_label ? ` · ${row.account_label}` : ""}` : "Not connected"}
                    </span>
                  </div>
                  <div className="text-sm text-muted-foreground">{row?.last_error ?? c.detail}</div>
                </div>
                {c.provider === "stripe" ? (
                  <Button size="sm" variant="outline" asChild><Link href={connected ? "/billing" : "/billing?tab=methods"}>{connected ? "Billing" : stripeConfigured() ? "Connect" : "Details"}</Link></Button>
                ) : connected && owner ? (
                  <DisconnectButton provider={c.provider} label={c.label} />
                ) : c.provider === "google" && owner && googleConfigured() ? (
                  <Button size="sm" variant="outline" asChild><a href="/api/google/connect?next=/settings">Connect</a></Button>
                ) : (
                  <Button size="sm" variant="outline" disabled>Coming soon</Button>
                )}
              </li>
            )
          })}
        </ul>
      </Section>

      <Section id="mcp" title="MCP">
        <McpSetup url={`${env.siteUrl}/api/mcp`} apps={aiApps} />
      </Section>

      <Section id="data" title="Your data" description="Download everything in your practice as a JSON file: clients, plans, check-ins, messages and payments.">
        <div><Button variant="outline" asChild><a href="/api/export" download><Download /> Export data</a></Button></div>
      </Section>

      {owner ? (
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
