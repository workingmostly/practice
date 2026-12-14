"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Archive, CalendarPlus, ExternalLink, Loader2, MoreHorizontal, Trash2, Video } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { NativeSelect } from "@/components/ui/native-select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { assignNutrition, assignProgram, deleteClient, saveNotes, setStatus, updateClient } from "@/app/(app)/clients/actions"
import { ContactIcon } from "./contact-icon"
import { StatusPill } from "./status-pill"
import { CONTACT_METHODS, NUTRITION_APPS, SPLITS, TRAINING_APPS, appOf, contactHref, labelOf } from "@/lib/clients"
import type { ClientDetail } from "@/lib/data/clients"
import { formatDay, formatMoney } from "@/lib/format"
import { AppIcon, ClientAvatar } from "./client-avatar"
import { ClientForm } from "./client-form"

export function ClientPanel({ detail }: { detail: ClientDetail }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const { client } = detail

  const close = () => {
    const p = new URLSearchParams(params)
    p.delete("client")
    p.delete("tab")
    router.push(p.size ? `${pathname}?${p}` : pathname, { scroll: false })
  }
  const tab = params.get("tab") ?? "overview"
  const setTab = (t: string) => {
    const p = new URLSearchParams(params)
    p.set("tab", t)
    router.replace(`${pathname}?${p}`, { scroll: false })
  }
  const contact = contactHref(client.preferred_contact, client.contact_handle, client.email, client.phone)

  return (
    <Sheet open onOpenChange={(o) => !o && close()}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-none md:w-2/3 lg:max-w-4xl">
        <SheetHeader className="border-b border-hairline px-5 pt-5 pb-4 sm:px-7">
          <div className="flex items-start gap-3 pr-8">
            <ClientAvatar name={client.name} src={client.avatar_url} className="size-12 text-sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <SheetTitle className="truncate text-lg">{client.name}</SheetTitle>
                <StatusPill status={client.status} />
              </div>
              <SheetDescription className="truncate">{client.goals.join(", ") || "No goals yet"}</SheetDescription>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {contact ? (
              <Button size="sm" variant="outline" asChild>
                <a href={contact} target={contact.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
                  <ContactIcon method={client.preferred_contact ?? (client.email ? "email" : "phone")} />
                  Message on {labelOf(CONTACT_METHODS, client.preferred_contact) ?? (client.email ? "email" : "phone")}
                </a>
              </Button>
            ) : null}
            <Button size="sm" variant="outline" asChild>
              <Link href={`/calendar?new=1&client=${client.id}`}><CalendarPlus /> Book session</Link>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link href={`/billing?new=1&client=${client.id}`}>Request payment</Link>
            </Button>
            <ClientMenu id={client.id} status={client.status} onDeleted={close} />
          </div>
        </SheetHeader>

        <Tabs value={tab} onValueChange={setTab} className="gap-0">
          <div className="overflow-x-auto border-b border-hairline px-5 sm:px-7">
            <TabsList variant="line" className="h-11">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="program">Program</TabsTrigger>
              <TabsTrigger value="nutrition">Nutrition</TabsTrigger>
              <TabsTrigger value="check-ins">Check-ins</TabsTrigger>
              <TabsTrigger value="billing">Billing</TabsTrigger>
              <TabsTrigger value="notes">Notes</TabsTrigger>
            </TabsList>
          </div>
          <div className="px-5 py-5 sm:px-7">
            <TabsContent value="overview"><Overview detail={detail} /></TabsContent>
            <TabsContent value="program"><ProgramTab detail={detail} /></TabsContent>
            <TabsContent value="nutrition"><NutritionTab detail={detail} /></TabsContent>
            <TabsContent value="check-ins"><CheckInsTab detail={detail} /></TabsContent>
            <TabsContent value="billing"><BillingTab detail={detail} /></TabsContent>
            <TabsContent value="notes"><NotesTab id={client.id} notes={client.notes ?? ""} /></TabsContent>
          </div>
        </Tabs>
      </SheetContent>
    </Sheet>
  )
}

function ClientMenu({ id, status, onDeleted }: { id: string; status: string; onDeleted: () => void }) {
  const [pending, start] = useTransition()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label="More" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {status === "archived" ? (
          <DropdownMenuItem onSelect={() => start(async () => { await setStatus(id, "active"); toast.success("Client restored") })}>
            <Archive /> Restore
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => start(async () => { await setStatus(id, "archived"); toast.success("Client archived") })}>
            <Archive /> Archive
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onSelect={() => {
            if (!confirm("Delete this client and everything stored about them? This can't be undone.")) return
            start(async () => { await deleteClient(id); toast.success("Client deleted"); onDeleted() })
          }}
        >
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mb-7">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border border-dashed border-hairline px-4 py-5 text-center text-sm text-muted-foreground">{children}</p>
}

function Overview({ detail }: { detail: ClientDetail }) {
  const { client } = detail
  const training = appOf(TRAINING_APPS, client.training_app)
  const nutritionApp = appOf(NUTRITION_APPS, client.nutrition_app)
  const program = detail.programHistory.find((p) => p.is_current)?.programs
  const plan = detail.nutritionHistory.find((n) => n.is_current)?.nutrition_plans
  const [editing, setEditing] = useState(false)

  return (
    <>
      <div className="mb-7 grid gap-3 sm:grid-cols-3">
        <Stat label="Program" value={program ? program.name : "Not set"} sub={program ? labelOf(SPLITS, program.split) : null} />
        <Stat label="Nutrition" value={plan ? (plan.calories ? `${plan.calories} kcal` : plan.name) : "Not set"} sub={plan?.protein_g ? `${plan.protein_g}g protein` : null} />
        <Stat label="Next session" value={detail.events[0]?.when ?? "None booked"} sub={detail.events[0]?.title ?? null} />
      </div>

      <Section title="Upcoming">
        {detail.events.length ? (
          <ul className="divide-y divide-hairline rounded-lg border border-hairline">
            {detail.events.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                <div className="min-w-0">
                  <div className="truncate font-medium">{e.title}</div>
                  <div className="text-xs text-muted-foreground">{e.when}{e.location ? ` · ${e.location}` : ""}</div>
                </div>
                {e.meet_url ? (
                  <Button size="sm" variant="outline" asChild><a href={e.meet_url} target="_blank" rel="noreferrer"><Video /> Join</a></Button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : <Empty>No sessions booked.</Empty>}
      </Section>

      <Section
        title="Details"
        action={<Button size="sm" variant="ghost" onClick={() => setEditing((v) => !v)}>{editing ? "Cancel" : "Edit"}</Button>}
      >
        {editing ? (
          <ClientForm
            action={updateClient.bind(null, client.id)}
            client={client}
            submitLabel="Save"
            onDone={() => { setEditing(false); toast.success("Saved") }}
          />
        ) : (
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <Detail label="Email" value={client.email} />
            <Detail label="Phone number" value={client.phone} />
            <Detail label="Preferred contact method" value={[labelOf(CONTACT_METHODS, client.preferred_contact), client.contact_handle].filter(Boolean).join(" · ") || null} />
            <Detail label="Started" value={client.started_on ? formatDay(client.started_on) : null} />
            <div>
              <dt className="text-xs text-muted-foreground">Training app</dt>
              <dd className="mt-0.5 flex items-center gap-1.5">{training ? <><AppIcon src={training.icon} label={training.label} />{training.label}</> : "Not set"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Nutrition app</dt>
              <dd className="mt-0.5 flex items-center gap-1.5">{nutritionApp ? <><AppIcon src={nutritionApp.icon} label={nutritionApp.label} />{nutritionApp.label}</> : "Not set"}</dd>
            </div>
          </dl>
        )}
      </Section>

      {detail.shares.length ? (
        <Section title="Shared content">
          <ul className="grid gap-1.5 text-sm">
            {detail.shares.map((s) => s.content_items ? (
              <li key={s.content_items.id}>
                <a href={s.content_items.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:underline">
                  {s.content_items.title} <ExternalLink className="size-3 text-muted-foreground" />
                </a>
              </li>
            ) : null)}
          </ul>
        </Section>
      ) : null}
    </>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string | null }) {
  return (
    <div className="rounded-xl border border-hairline px-3.5 py-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 truncate font-medium">{value}</div>
      {sub ? <div className="truncate text-xs text-muted-foreground">{sub}</div> : null}
    </div>
  )
}

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words">{value || "Not set"}</dd>
    </div>
  )
}

function Assign({ options, current, onAssign, noun, newHref }: {
  options: { id: string; name: string }[]; current: string | null; onAssign: (id: string | null) => Promise<void>; noun: string; newHref: string
}) {
  const [pending, start] = useTransition()
  if (!options.length) {
    return <Button size="sm" variant="outline" asChild><Link href={newHref}>Create a {noun}</Link></Button>
  }
  return (
    <div className="flex items-center gap-2">
      {pending ? <Loader2 className="size-4 animate-spin text-muted-foreground" /> : null}
      <NativeSelect
        aria-label={`Assign ${noun}`}
        className="w-56"
        value={current ?? ""}
        disabled={pending}
        onChange={(e) => {
          const v = e.target.value || null
          start(async () => { await onAssign(v); toast.success(v ? `${noun[0].toUpperCase() + noun.slice(1)} assigned` : `${noun[0].toUpperCase() + noun.slice(1)} removed`) })
        }}
      >
        <option value="">No {noun}</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </NativeSelect>
    </div>
  )
}

function ProgramTab({ detail }: { detail: ClientDetail }) {
  const current = detail.programHistory.find((p) => p.is_current)
  const past = detail.programHistory.filter((p) => !p.is_current)
  return (
    <>
      <Section
        title="Current program"
        action={<Assign options={detail.allPrograms} current={current?.programs?.id ?? null} onAssign={(id) => assignProgram(detail.client.id, id)} noun="program" newHref="/programs/new" />}
      >
        {current?.programs ? (
          <Link href={`/programs/${current.programs.id}`} className="block rounded-xl border border-hairline px-4 py-3 hover:bg-muted/50">
            <div className="font-medium">{current.programs.name}</div>
            <div className="text-sm text-muted-foreground">
              {[labelOf(SPLITS, current.programs.split), current.programs.weeks ? `${current.programs.weeks} weeks` : null, `since ${formatDay(current.starts_on)}`].filter(Boolean).join(" · ")}
            </div>
          </Link>
        ) : <Empty>No program assigned.</Empty>}
      </Section>
      {past.length ? (
        <Section title="Previous programs">
          <History items={past.map((p) => ({ id: p.id, name: p.programs?.name ?? "Deleted program", from: p.starts_on, to: p.ends_on }))} />
        </Section>
      ) : null}
    </>
  )
}

function NutritionTab({ detail }: { detail: ClientDetail }) {
  const current = detail.nutritionHistory.find((n) => n.is_current)
  const past = detail.nutritionHistory.filter((n) => !n.is_current)
  const plan = current?.nutrition_plans
  return (
    <>
      <Section
        title="Current plan"
        action={<Assign options={detail.allPlans} current={plan?.id ?? null} onAssign={(id) => assignNutrition(detail.client.id, id)} noun="nutrition plan" newHref="/programs/nutrition/new" />}
      >
        {plan ? (
          <Link href={`/programs/nutrition/${plan.id}`} className="block rounded-xl border border-hairline px-4 py-3 hover:bg-muted/50">
            <div className="font-medium">{plan.name}</div>
            <div className="mt-2 grid grid-cols-4 gap-2 text-sm">
              <Macro label="Calories" value={plan.calories} unit="kcal" />
              <Macro label="Protein" value={plan.protein_g} unit="g" />
              <Macro label="Carbs" value={plan.carbs_g} unit="g" />
              <Macro label="Fat" value={plan.fat_g} unit="g" />
            </div>
          </Link>
        ) : <Empty>No nutrition plan assigned.</Empty>}
      </Section>
      {past.length ? (
        <Section title="Previous plans">
          <History items={past.map((p) => ({ id: p.id, name: p.nutrition_plans?.name ?? "Deleted plan", from: p.starts_on, to: p.ends_on }))} />
        </Section>
      ) : null}
    </>
  )
}

function Macro({ label, value, unit }: { label: string; value: number | null; unit: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value != null ? `${value}${unit === "g" ? "g" : ` ${unit}`}` : "–"}</div>
    </div>
  )
}

function History({ items }: { items: { id: string; name: string; from: string; to: string | null }[] }) {
  return (
    <ul className="divide-y divide-hairline rounded-lg border border-hairline text-sm">
      {items.map((i) => (
        <li key={i.id} className="flex justify-between gap-3 px-3.5 py-2.5">
          <span className="truncate">{i.name}</span>
          <span className="shrink-0 text-muted-foreground">{formatDay(i.from)}{i.to ? ` – ${formatDay(i.to)}` : ""}</span>
        </li>
      ))}
    </ul>
  )
}

const CHECK_IN_STATUS: Record<string, string> = { upcoming: "Upcoming", to_review: "To review", done: "Done", missed: "Missed" }

function CheckInsTab({ detail }: { detail: ClientDetail }) {
  return (
    <Section
      title="Check-ins"
      action={<Button size="sm" variant="outline" asChild><Link href={`/calendar?new=1&kind=check_in&client=${detail.client.id}`}>Book check-in</Link></Button>}
    >
      {detail.checkIns.length ? (
        <ul className="divide-y divide-hairline rounded-lg border border-hairline text-sm">
          {detail.checkIns.map((c) => (
            <li key={c.id}>
              <Link href={`/check-ins/${c.id}`} className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-muted/50">
                <div className="min-w-0">
                  <div className="font-medium">{c.scheduled_at ? formatDay(c.scheduled_at, detail.timezone) : "Unscheduled"}</div>
                  <div className="truncate text-xs text-muted-foreground">{c.notes?.slice(0, 120) || (c.transcript_source ? "Transcript attached" : "No notes yet")}</div>
                </div>
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs">{CHECK_IN_STATUS[c.status] ?? c.status}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <Empty>No check-ins yet.</Empty>}
    </Section>
  )
}

const INVOICE_STATUS: Record<string, string> = { draft: "Draft", open: "Unpaid", paid: "Paid", failed: "Failed", void: "Void" }

function BillingTab({ detail }: { detail: ClientDetail }) {
  return (
    <Section
      title="Payments"
      action={<Button size="sm" variant="outline" asChild><Link href={`/billing?new=1&client=${detail.client.id}`}>Request payment</Link></Button>}
    >
      {detail.invoices.length ? (
        <ul className="divide-y divide-hairline rounded-lg border border-hairline text-sm">
          {detail.invoices.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="truncate font-medium">{i.description}</div>
                <div className="text-xs text-muted-foreground">{formatDay(i.created_at, detail.timezone)}</div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="font-medium">{formatMoney(i.amount_pence, i.currency)}</span>
                <span className={i.status === "paid" ? "text-xs text-emerald-700" : i.status === "failed" ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
                  {INVOICE_STATUS[i.status] ?? i.status}
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty>No payments yet.</Empty>}
    </Section>
  )
}

function NotesTab({ id, notes }: { id: string; notes: string }) {
  const [value, setValue] = useState(notes)
  const [saved, setSaved] = useState(notes)
  const [pending, start] = useTransition()
  const dirty = value !== saved
  return (
    <Section title="Notes">
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => dirty && start(async () => { await saveNotes(id, value); setSaved(value) })}
        placeholder="Injuries, preferences, life stuff worth remembering…"
        className="min-h-64"
      />
      <p className="mt-2 text-xs text-muted-foreground">{pending ? "Saving…" : dirty ? "Unsaved changes: they save when you click away." : "Saved"}</p>
    </Section>
  )
}
