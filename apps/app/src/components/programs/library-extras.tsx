import Link from "next/link"
import { ChevronDown } from "lucide-react"
import { AppIcon, ClientAvatar } from "@/components/clients/client-avatar"
import { APP_GUIDES } from "@/lib/app-guides"
import { NUTRITION_APPS, TRAINING_APPS } from "@/lib/clients"
import { getScope } from "@/lib/dal"

type Kind = "training" | "nutrition"

/** Active clients who aren't on a plan of this kind: the people to sort out next. */
export async function WithoutPlan({ kind }: { kind: Kind }) {
  const { supabase, wsId } = await getScope()
  const rel = kind === "training" ? "client_programs" : "client_nutrition"
  const { data } = await supabase
    .from("clients")
    .select(`id, name, avatar_url, ${rel}(is_current)`)
    .eq("workspace_id", wsId)
    .eq("status", "active")
    .order("name")
  const clients = (data ?? []) as unknown as { id: string; name: string; avatar_url: string | null; [k: string]: unknown }[]
  if (!clients.length) return null
  const without = clients.filter((c) => !(c[rel] as { is_current: boolean }[]).some((a) => a.is_current))
  const noun = kind === "training" ? "training plan" : "nutrition plan"

  return (
    <section className="rounded-xl border border-hairline p-4">
      <h2 className="text-sm font-semibold">Clients without a {noun}</h2>
      {without.length ? (
        <>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {without.length} of {clients.length} active client{clients.length === 1 ? "" : "s"}. Open a client to give them a plan.
          </p>
          <ul className="mt-3 grid gap-0.5">
            {without.slice(0, 8).map((c) => (
              <li key={c.id}>
                <Link href={`/clients?client=${c.id}`} className="-mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-muted/60">
                  <ClientAvatar name={c.name} src={c.avatar_url} className="size-6 text-[10px]" />
                  <span className="truncate">{c.name}</span>
                </Link>
              </li>
            ))}
          </ul>
          {without.length > 8 ? (
            <Link href="/clients" className="mt-2 inline-block text-sm text-muted-foreground underline-offset-2 hover:underline">
              and {without.length - 8} more
            </Link>
          ) : null}
        </>
      ) : (
        <p className="mt-0.5 text-sm text-muted-foreground">Every active client is on one.</p>
      )}
    </section>
  )
}

/**
 * The apps clients log in, with the quickest way to follow along in each. None of them let
 * other software read clients' data, so apps clients use come first and the rest fold away.
 */
export async function ClientApps({ kind }: { kind: Kind }) {
  const { supabase, wsId } = await getScope()
  const col = kind === "training" ? "training_app" : "nutrition_app"
  const { data } = await supabase.from("clients").select(`id, name, ${col}`).eq("workspace_id", wsId).neq("status", "archived")
  const clients = (data ?? []) as unknown as ({ id: string; name: string } & Record<string, string | null>)[]
  const apps = (kind === "training" ? TRAINING_APPS : NUTRITION_APPS)
    .filter((a) => APP_GUIDES[a.value])
    .map((a) => ({ ...a, using: clients.filter((c) => c[col] === a.value) }))
  const used = apps.filter((a) => a.using.length).sort((a, b) => b.using.length - a.using.length)
  const rest = apps.filter((a) => !a.using.length)

  return (
    <section>
      <h2 className="text-sm font-semibold">Following clients in their apps</h2>
      <p className="mt-0.5 mb-3 max-w-2xl text-sm text-muted-foreground">
        {kind === "training" ? "Workout apps" : "Food tracking apps"} don&apos;t let other software read clients&apos; data, so here&apos;s the quickest way to keep up with each.
        Set a client&apos;s app on their profile.
      </p>
      {used.length ? (
        <ul className="grid gap-3 md:grid-cols-2">{used.map((a) => <AppCard key={a.value} app={a} />)}</ul>
      ) : null}
      {rest.length ? (
        <details className="group mt-3" open={!used.length}>
          <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            {used.length ? `Other apps (${rest.length})` : "All apps"}
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
          </summary>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">{rest.map((a) => <AppCard key={a.value} app={a} />)}</ul>
        </details>
      ) : null}
    </section>
  )
}

function AppCard({ app }: { app: { value: string; label: string; icon: string | null; using: { id: string; name: string }[] } }) {
  const g = APP_GUIDES[app.value]
  return (
    <li className="rounded-xl border border-hairline p-4">
      <div className="flex items-center gap-2.5">
        <AppIcon src={app.icon} label={app.label} className="size-7 rounded-md" />
        <div className="flex-1 font-medium">{app.label}</div>
        <span className="text-xs text-muted-foreground">{app.using.length ? `${app.using.length} client${app.using.length === 1 ? "" : "s"}` : "No clients"}</span>
      </div>
      <p className="mt-2.5 text-sm">{g.how}</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        {g.steps.map((s) => <li key={s}>{s}</li>)}
      </ol>
      {app.using.length ? (
        <p className="mt-3 text-xs text-muted-foreground">
          {app.using.slice(0, 6).map((c, i) => (
            <span key={c.id}>{i ? ", " : ""}<Link href={`/clients?client=${c.id}`} className="underline-offset-2 hover:underline">{c.name}</Link></span>
          ))}
          {app.using.length > 6 ? ` and ${app.using.length - 6} more` : ""}
        </p>
      ) : null}
    </li>
  )
}
