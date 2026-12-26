"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Archive, CalendarDays, CalendarPlus, ClipboardCheck, Dumbbell, ExternalLink, Folder, Loader2, Maximize2, MoreHorizontal, Receipt, Salad, Trash2, Video, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { NativeSelect } from "@/components/ui/native-select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { askPlan, planToast } from "@/components/plan/plan-gate"
import { assignNutrition, assignProgram, deleteClient, saveNotes, setStatus, updateClient } from "@/app/(app)/clients/actions"
import { logCheckIn } from "@/app/(app)/check-ins/actions"
import { ContactIcon } from "./contact-icon"
import { StatusPill } from "./status-pill"
import { CONTACT_METHODS, NUTRITION_APPS, TRAINING_APPS, appOf, contactHref, labelOf } from "@/lib/clients"
import type { ClientDetail } from "@/lib/data/clients"
import { coachesNutrition, coachesTraining, type Offers } from "@/lib/offers"
import { cn } from "@/lib/utils"
import { formatDay, formatMoney } from "@/lib/format"
import { INTERVAL_NOUN, type Interval } from "@/lib/subscriptions"
import { AppIcon, ClientAvatar } from "./client-avatar"
import { ClientForm } from "./client-form"
import { CopyNutritionLink } from "@/components/nutrition/copy-link"
import { planMessage } from "@/lib/messages"
import { SendLink } from "./send-link"
import { WorkoutHistory } from "./workout-history"
import { ClientWaiver } from "@/components/waivers/client-waiver"
import { AlreadyTaking, alreadyTitle } from "@/components/supplements/already-taking"
import type { Ask, Given } from "@/lib/data/give-plan"
import { ClientSupplements } from "@/components/supplements/client-supplements"
import { NutrientReview } from "@/components/nutrition/nutrient-review"
import { extrasText, toExtras } from "@/lib/plan-extras"
import { FoodLog } from "@/components/nutrition/food-log"
import { RemindButton, RemindDialog } from "@/components/billing/remind-dialog"
import type { Reminder } from "@/lib/reminders"
import { PhotoButton } from "./client-photo"
import { getPanelState, setOpening, setShown, usePanelState } from "./panel-opening"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/empty-state"
import type { LucideIcon } from "lucide-react"

const PANEL_CLASS =
  "fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background outline-none md:absolute md:inset-auto md:top-0 md:right-0 md:h-[calc(100dvh-1rem)] md:w-2/3 md:max-w-4xl md:border-l md:border-hairline md:shadow-[-16px_0_40px_-24px_rgba(17,17,17,.18)]"
const PANEL_IN = "animate-in duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] slide-in-from-right-8 fade-in-0"

/** The URL without the open client, for closing the panel. */
function closedHref() {
  const p = new URLSearchParams(window.location.search)
  p.delete("client")
  p.delete("tab")
  return p.size ? `${window.location.pathname}?${p}` : window.location.pathname
}

/**
 * The panel over the clients table. A zero-height anchor stuck to the top of the page pane keeps it in
 * view while the table scrolls; it covers the right of the pane, title row included, with no backdrop
 * or blur. On phones it fills the screen.
 */
function PanelFrame({ label, animate, panelRef, children }: { label: string; animate: boolean; panelRef?: React.Ref<HTMLElement>; children: React.ReactNode }) {
  return (
    <div className="md:sticky md:top-0 md:z-30 md:h-0">
      <aside ref={panelRef} tabIndex={-1} aria-label={label} data-client-panel className={cn(PANEL_CLASS, animate && PANEL_IN)}>
        {children}
      </aside>
    </div>
  )
}

export function ClientPanel({ detail }: { detail: ClientDetail }) {
  const router = useRouter()
  const { client } = detail
  const { opening } = usePanelState()
  // If the click already showed this client's placeholder, swap in place rather than sliding in again.
  const [animate] = useState(() => getPanelState().opening?.id !== client.id)
  // Closing hides the panel at once; the URL catches up after.
  const [closed, setClosed] = useState(false)

  const close = () => {
    setClosed(true)
    setShown(null)
    setOpening(null)
    router.push(closedHref(), { scroll: false })
  }
  const tab = useSearchParams().get("tab")
  const fullPage = `/clients/${client.id}${tab ? `?tab=${tab}` : ""}`

  // A click on their row after closing reopens it.
  if (closed && opening?.id === client.id) setClosed(false)
  // This client's full panel is on screen, so their placeholder (if any) can go.
  useEffect(() => {
    if (opening?.id === client.id) setOpening(null)
  }, [opening, client.id])
  useEffect(() => {
    if (closed) return
    setShown(client.id)
    return () => { if (getPanelState().shown === client.id) setShown(null) }
  }, [closed, client.id])

  // Not a modal: the page behind stays usable. Escape closes it, and focus moves into it on open.
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    if (closed) return
    panel.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("[role=dialog], [role=menu], [role=listbox]")) close()
    }
    // Pressing off the panel closes it, except on things that do their own thing: another client's row
    // (switches to them), links (they navigate), and menus, dropdowns or dialogs opened from the panel.
    // It goes by the press, not the click: an open menu stops the page taking clicks, so the click that
    // opened it from the panel would otherwise land on the page behind and close the panel. And while
    // a menu, dropdown or dialog is open, a press outside only closes that.
    const onPress = (e: PointerEvent) => {
      const t = e.target as Element | null
      if (!t?.isConnected || e.button !== 0) return
      if (document.querySelector("[role=menu], [role=listbox], [role=dialog], [role=alertdialog]")) return
      if (t.closest("[data-client-panel], [data-client-open], a[href], [data-radix-popper-content-wrapper], [data-slot$=overlay], [data-sonner-toaster]")) return
      close()
    }
    window.addEventListener("keydown", onKey)
    document.addEventListener("pointerdown", onPress)
    return () => {
      window.removeEventListener("keydown", onKey)
      document.removeEventListener("pointerdown", onPress)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closed])

  if (closed) return null
  return (
    <PanelFrame label={client.name} animate={animate} panelRef={panel}>
      <ClientProfile
        detail={detail}
        onDeleted={close}
        corner={
          <>
            <Button variant="ghost" size="icon-sm" asChild>
              <Link href={fullPage} aria-label="Open full page" title="Open full page"><Maximize2 /></Link>
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={close} aria-label="Close" title="Close">
              <X />
            </Button>
          </>
        }
      />
    </PanelFrame>
  )
}

/**
 * The panel as it looks the moment a row is clicked: the client's name, photo, status and goals from
 * the row, with the rest loading. Replaced by the full panel when the server's reply arrives.
 */
export function OpeningPanel() {
  const router = useRouter()
  const { opening, shown } = usePanelState()
  const show = opening && opening.id !== shown ? opening : null

  useEffect(() => {
    if (!show) return
    const cancel = () => {
      setOpening(null)
      if (!getPanelState().shown) router.push(closedHref(), { scroll: false })
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") cancel() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [show, router])

  if (!show) return null
  // Switching from one open client to another swaps in place; opening from nothing slides in.
  const c = show
  return (
    <PanelFrame label={c.name} animate={!shown}>
      <div className="relative border-b border-hairline px-5 pt-5 pb-4 sm:px-7">
        <div className="absolute top-3 right-3 flex gap-0.5">
          <Button variant="ghost" size="icon-sm" disabled aria-label="Open full page"><Maximize2 /></Button>
          <Button variant="ghost" size="icon-sm" aria-label="Close" title="Close" onClick={() => { setOpening(null); if (!getPanelState().shown) router.push(closedHref(), { scroll: false }) }}>
            <X />
          </Button>
        </div>
        <div className="flex items-start gap-3 pr-20">
          <ClientAvatar name={c.name} src={c.avatarUrl} className="size-12 text-sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-lg font-semibold">{c.name}</h2>
              <StatusPill status={c.status} />
            </div>
            <p className="truncate text-sm text-muted-foreground">{c.goals.join(", ") || "No goals yet"}</p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <Skeleton className="h-8 w-36 rounded-lg" />
          <Skeleton className="h-8 w-28 rounded-lg" />
          <Skeleton className="h-8 w-32 rounded-lg" />
        </div>
      </div>
      <div className="flex h-11 items-center gap-5 border-b border-hairline px-5 sm:px-7">
        {tabsFor(c.offers).map(([, t], i) => (
          <span key={t} className={cn("text-sm", i === 0 ? "font-medium text-foreground" : "text-muted-foreground")}>{t}</span>
        ))}
      </div>
      <div className="grid gap-4 px-5 py-5 sm:px-7">
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
        </div>
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    </PanelFrame>
  )
}

const onPlans = (d: ClientDetail) => ({ training: d.programHistory.some((p) => p.is_current), nutrition: d.nutritionHistory.some((n) => n.is_current) || d.supplements.items.length > 0 })

/** The profile's tabs, without Training or Nutrition for a practice that doesn't coach it, unless the client's on a plan of that kind. */
function tabsFor(offers: Offers, on?: { training: boolean; nutrition: boolean }): [string, string][] {
  return [
    ["overview", "Overview"],
    ...(coachesTraining(offers) || on?.training ? [["program", "Training"] as [string, string]] : []),
    ...(coachesNutrition(offers) || on?.nutrition ? [["nutrition", "Nutrition"] as [string, string]] : []),
    ["check-ins", "Check-ins"],
    ["billing", "Billing"],
    ["notes", "Notes"],
  ]
}

/**
 * A client's profile: who they are, quick actions, and tabs for their program, nutrition, check-ins,
 * billing and notes. Shown in the panel over the clients table, and on its own page at /clients/[id].
 */
export function ClientProfile({
  detail, corner, onDeleted, page = false,
}: { detail: ClientDetail; corner?: React.ReactNode; onDeleted?: () => void; page?: boolean }) {
  const router = useRouter()
  const params = useSearchParams()
  const { client } = detail
  // The tab is kept here and written to the address bar directly: the profile already has every tab's
  // data, so switching needs nothing from the server.
  const tabs = tabsFor(detail.offers, onPlans(detail))
  const [tab, setTabState] = useState(() => {
    const t = params.get("tab")
    return t && tabs.some(([v]) => v === t) ? t : "overview"
  })
  const setTab = (t: string) => {
    setTabState(t)
    const p = new URLSearchParams(window.location.search)
    p.set("tab", t)
    window.history.replaceState(null, "", `${window.location.pathname}?${p}`)
  }
  const contact = contactHref(client.preferred_contact, client.contact_handle, client.email, client.phone)
  const pad = page ? "px-4 sm:px-6" : "px-5 sm:px-7"

  return (
    <>
      <div className={cn("relative border-b border-hairline pt-5 pb-4", pad)}>
        {corner ? <div className="absolute top-3 right-3 flex gap-0.5">{corner}</div> : null}
        <div className={cn("flex items-start gap-3", corner && "pr-20")}>
          <PhotoButton id={client.id} name={client.name} url={client.avatar_url} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-lg font-semibold">{client.name}</h2>
              <StatusPill status={client.status} />
            </div>
            <p className="truncate text-sm text-muted-foreground">{client.goals.join(", ") || "No goals yet"}</p>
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
          <ClientMenu id={client.id} status={client.status} signed={Boolean(detail.waiver.latest)} onDeleted={onDeleted ?? (() => router.push("/clients"))} />
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="gap-0">
        <div className={cn("overflow-x-auto border-b border-hairline", pad)}>
          <TabsList variant="line" className="h-11">
            {tabs.map(([v, label]) => <TabsTrigger key={v} value={v}>{label}</TabsTrigger>)}
          </TabsList>
        </div>
        <div className={cn("py-5", pad, page && "max-w-4xl")}>
          <TabsContent value="overview"><Overview detail={detail} onTab={setTab} /></TabsContent>
          <TabsContent value="program"><ProgramTab detail={detail} /></TabsContent>
          <TabsContent value="nutrition"><NutritionTab detail={detail} /></TabsContent>
          <TabsContent value="check-ins"><CheckInsTab detail={detail} /></TabsContent>
          <TabsContent value="billing"><BillingTab detail={detail} /></TabsContent>
          <TabsContent value="notes"><NotesTab id={client.id} notes={client.notes ?? ""} /></TabsContent>
        </div>
      </Tabs>
    </>
  )
}

function ClientMenu({ id, status, signed, onDeleted }: { id: string; status: string; signed: boolean; onDeleted: () => void }) {
  const [pending, start] = useTransition()
  const change = (to: "active" | "archived", done: string) => start(async () => {
    const res = await setStatus(id, to)
    if (res.gate) askPlan({ gate: res.gate, go: () => change(to, done) })
    else if (res.error) toast.error(res.error)
    else planToast(done, res.monthly)
  })
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label="More" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {status === "archived" ? (
          <DropdownMenuItem onSelect={() => change("active", "Client restored")}>
            <Archive /> Restore
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => change("archived", "Client archived")}>
            <Archive /> Archive
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onSelect={() => {
            if (!confirm(signed
              ? "Delete this client and everything stored about them, including their signed waiver? This can't be undone. An injury claim can be made up to three years later, or longer for under-18s, so you may want to archive them instead."
              : "Delete this client and everything stored about them? This can't be undone.")) return
            start(async () => { const { monthly } = await deleteClient(id); planToast("Client deleted", monthly); onDeleted() })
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

function Empty({ icon, children }: { icon: LucideIcon; children: string }) {
  return <EmptyState icon={icon} title={children} size="compact" className="max-w-none rounded-lg border border-dashed border-hairline py-6" />
}

function Overview({ detail, onTab }: { detail: ClientDetail; onTab: (tab: string) => void }) {
  const { client } = detail
  const training = appOf(TRAINING_APPS, client.training_app)
  const nutritionApp = appOf(NUTRITION_APPS, client.nutrition_app)
  const program = detail.programHistory.find((p) => p.is_current)?.programs
  const plan = detail.nutritionHistory.find((n) => n.is_current)?.nutrition_plans
  const [editing, setEditing] = useState(false)
  const on = onPlans(detail)
  const showTraining = coachesTraining(detail.offers) || on.training
  const showNutrition = coachesNutrition(detail.offers) || on.nutrition
  const saved = (_?: string, monthly?: number | null) => { setEditing(false); planToast("Saved", monthly) }

  return (
    <>
      <div className={cn("mb-7 grid gap-3", showTraining && showNutrition ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
        {showTraining ? <Stat label="Training" value={program ? program.name : "Not set"} sub={program ? planSummary(program) : null} /> : null}
        {showNutrition ? <Stat label="Nutrition" value={plan ? (plan.calories ? `${plan.calories} kcal` : plan.name) : "Not set"} sub={plan?.protein_g ? `${plan.protein_g}g protein` : null} /> : null}
        <Stat label="Next session" value={detail.events[0]?.when ?? "None booked"} sub={detail.events[0]?.title ?? null} />
      </div>

      {detail.waiver.ready ? <Section title="Waiver"><ClientWaiver detail={detail} /></Section> : null}

      {showTraining && detail.workouts.length ? (
        <Section title="Latest workouts" action={<Button size="sm" variant="ghost" onClick={() => onTab("program")}>See all</Button>}>
          <WorkoutHistory workouts={detail.workouts.slice(0, 3)} timezone={detail.timezone} />
        </Section>
      ) : null}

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
        ) : <Empty icon={CalendarDays}>No sessions booked</Empty>}
      </Section>

      <Section
        title="Details"
        action={<Button size="sm" variant="ghost" onClick={() => setEditing((v) => !v)}>{editing ? "Cancel" : "Edit"}</Button>}
      >
        {editing ? (
          <ClientForm
            action={updateClient.bind(null, client.id)}
            client={client}
            offers={detail.offers}
            submitLabel="Save"
            onDone={saved}
            onGate={(gate, form) => askPlan({
              gate,
              go: async () => {
                const res = await updateClient(client.id, null, form)
                if (res?.ok) saved(res.id, res.monthly)
                else toast.error(res?.error ?? "Couldn't save. Please try again.")
              },
            })}
          />
        ) : (
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <Detail label="Email" value={client.email} />
            <Detail label="Phone number" value={client.phone} />
            <Detail label="Preferred contact method" value={[labelOf(CONTACT_METHODS, client.preferred_contact), client.contact_handle].filter(Boolean).join(" · ") || null} />
            <Detail label="Started" value={client.started_on ? formatDay(client.started_on) : null} />
            {showTraining ? (
              <div>
                <dt className="text-xs text-muted-foreground">Training app</dt>
                <dd className="mt-0.5 flex items-center gap-1.5">{training ? <><AppIcon src={training.icon} label={training.label} />{training.label}</> : "Not set"}</dd>
              </div>
            ) : null}
            {showNutrition ? (
              <div>
                <dt className="text-xs text-muted-foreground">Nutrition app</dt>
                <dd className="mt-0.5 flex items-center gap-1.5">{nutritionApp ? <><AppIcon src={nutritionApp.icon} label={nutritionApp.label} />{nutritionApp.label}</> : "Not set"}</dd>
              </div>
            ) : null}
          </dl>
        )}
      </Section>

      {/* Optional, so it only takes the top spot once the practice uses it. */}
      {detail.waiver.ready ? null : <Section title="Waiver"><ClientWaiver detail={detail} /></Section>}

      {detail.shares.length || detail.folders.length ? (
        <Section title="Shared content">
          <ul className="grid gap-1.5 text-sm">
            {detail.folders.map((f) => (
              <li key={f.id}>
                <Link href={`/content/folders/${f.id}`} className="inline-flex items-center gap-1.5 hover:underline">
                  <Folder className="size-3.5 text-muted-foreground" /> {f.name}
                </Link>
              </li>
            ))}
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

function Assign({ options, current, onAssign, noun, newHref, onAsk }: {
  options: { id: string; name: string }[]; current: string | null; onAssign: (id: string | null) => Promise<Given | void>; noun: string; newHref: string
  /** There's something to ask before it's given to them. */
  onAsk?: (planId: string, ask: Ask) => void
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
          start(async () => { const res = await onAssign(v); if (res?.error) { toast.error(res.error); return } if (res?.ask && v) { onAsk?.(v, res.ask); return } toast.success(v ? `${noun[0].toUpperCase() + noun.slice(1)} assigned` : `${noun[0].toUpperCase() + noun.slice(1)} removed`) })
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
      <CurrentProgram detail={detail} current={current} />
      {current || detail.workouts.length ? (
        <Section title="Workouts">
          {detail.workouts.length ? <WorkoutHistory workouts={detail.workouts} timezone={detail.timezone} /> : (
            <p className="rounded-xl border border-dashed border-hairline px-4 py-5 text-sm text-pretty text-muted-foreground">
              When {detail.client.name.split(" ")[0]} finishes a workout from their plan link, it shows up here.
            </p>
          )}
        </Section>
      ) : null}
      {past.length ? (
        <Section title="Previous plans">
          <History items={past.map((p) => ({ id: p.id, name: p.programs?.name ?? "Deleted plan", from: p.starts_on, to: p.ends_on }))} />
        </Section>
      ) : null}
    </>
  )
}

function CurrentProgram({ detail, current }: { detail: ClientDetail; current: ClientDetail["programHistory"][number] | undefined }) {
  const plan = current?.programs
  return (
    <Section
      title="Current training plan"
      action={<Assign options={detail.allPrograms} current={plan?.id ?? null} onAssign={(id) => assignProgram(detail.client.id, id)} noun="training plan" newHref="/training?new=1" />}
    >
      {current && plan ? (
        <>
          <Link href={`/training/${plan.id}`} className="block rounded-xl border border-hairline px-4 py-3 hover:bg-muted/50">
            <div className="font-medium">{plan.name}</div>
            <div className="text-sm text-muted-foreground">
              {[planSummary(plan), `since ${formatDay(current.starts_on)}`].filter(Boolean).join(" · ")}
            </div>
          </Link>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <SendLink client={detail.client} what="plan" subject="Your training plan" text={planMessage(detail.client.name.split(" ")[0], current.link)} link={current.link} />
          </div>
        </>
      ) : <Empty icon={Dumbbell}>No training plan yet</Empty>}
    </Section>
  )
}

function NutritionTab({ detail }: { detail: ClientDetail }) {
  const current = detail.nutritionHistory.find((n) => n.is_current)
  const past = detail.nutritionHistory.filter((n) => !n.is_current)
  const plan = current?.nutrition_plans
  const extras = toExtras(plan?.extras)
  const [asking, setAsking] = useState<{ id: string; ask: Ask } | null>(null)
  const [pending, start] = useTransition()
  return (
    <>
      <Section
        title="Current plan"
        action={<Assign options={detail.allPlans} current={plan?.id ?? null} onAssign={(id) => assignNutrition(detail.client.id, id)} noun="nutrition plan" newHref="/nutrition/new" onAsk={(id, ask) => setAsking({ id, ask })} />}
      >
        {asking ? (
          <div className="mb-3 rounded-xl border border-hairline bg-muted/40 p-4">
            <p className="text-sm font-medium">{alreadyTitle(asking.ask.names)}</p>
            <p className="mt-0.5 mb-3 text-sm text-muted-foreground">So does “{detail.allPlans.find((p) => p.id === asking.id)?.name}”. What should happen to theirs?</p>
            <AlreadyTaking
              names={asking.ask.names} pending={pending} onCancel={() => setAsking(null)}
              onChoose={(choice) => start(async () => {
                const res = await assignNutrition(detail.client.id, asking.id, choice)
                if (res.error) { toast.error(res.error); return }
                setAsking(null); toast.success("Nutrition plan assigned")
              })}
            />
          </div>
        ) : null}
        {plan ? (
          <Link href={`/nutrition/${plan.id}`} className="block rounded-xl border border-hairline px-4 py-3 hover:bg-muted/50">
            <div className="font-medium">{plan.name}</div>
            <div className={cn("mt-2 grid grid-cols-4 gap-2 text-sm", !(plan.calories || plan.protein_g || plan.carbs_g || plan.fat_g) && extras.no_diary && "hidden")}>
              <Macro label="Calories" value={plan.calories} unit="kcal" />
              <Macro label="Protein" value={plan.protein_g} unit="g" />
              <Macro label="Carbs" value={plan.carbs_g} unit="g" />
              <Macro label="Fat" value={plan.fat_g} unit="g" />
            </div>
            {extrasText(extras) ? <p className="mt-2 text-xs text-muted-foreground">Plus {extrasText(extras).charAt(0).toLowerCase()}{extrasText(extras).slice(1)}</p> : null}
          </Link>
        ) : <Empty icon={Salad}>No nutrition plan yet</Empty>}
      </Section>
      {detail.offers.includes("supplements") || detail.supplements.items.length ? <ClientSupplements detail={detail} showLink={!plan || Boolean(extras.no_diary && !detail.foods.length)} /> : null}
      {plan && detail.foods.length && (extras.targets || extras.detailed) ? (
        <Section title="An average day"><NutrientReview logs={detail.foods} today={detail.today} plan={plan} targets={extras.targets ?? []} supplements={detail.supplements.items} answer={detail.supplements.answer} /></Section>
      ) : null}
      {(plan && !extras.no_diary) || detail.foods.length ? (
        <Section title="Food diary" action={plan ? <CopyNutritionLink name={detail.client.name} link={detail.nutritionLink} /> : null}>
          {detail.foods.length ? <FoodLog logs={detail.foods} feelings={detail.feelings} calories={plan?.calories ?? null} protein={plan?.protein_g ?? null} /> : (
            <p className="rounded-xl border border-dashed border-hairline px-4 py-5 text-sm text-pretty text-muted-foreground">
              Send {detail.client.name.split(" ")[0]} their link to see their targets and log what they eat. It shows up here.
            </p>
          )}
        </Section>
      ) : null}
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
  const [logging, log] = useTransition()
  return (
    <Section
      title="Check-ins"
      action={
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" disabled={logging} title="For a check-in by message or form" onClick={() => log(() => logCheckIn(detail.client.id))}>
            {logging ? <Loader2 className="animate-spin" /> : null} Log check-in
          </Button>
          <Button size="sm" variant="outline" asChild><Link href={`/calendar?new=1&kind=check_in&client=${detail.client.id}`}>Book check-in</Link></Button>
        </div>
      }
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
      ) : <Empty icon={ClipboardCheck}>No check-ins yet</Empty>}
    </Section>
  )
}

const INVOICE_STATUS: Record<string, string> = { draft: "Draft", open: "Unpaid", paid: "Paid", failed: "Failed", void: "Void" }

/** E.g. "4 days · 8 weeks". */
function planSummary(p: { weeks: number | null; program_days: { id: string }[] }) {
  const n = p.program_days.length
  return [`${n} day${n === 1 ? "" : "s"}`, p.weeks ? `${p.weeks} weeks` : null].filter(Boolean).join(" · ")
}

const SUBSCRIPTION_STATUS: Record<string, string> = { pending: "Waiting to start", active: "Active", paused: "Paused", past_due: "Payment failed" }

function BillingTab({ detail }: { detail: ClientDetail }) {
  const [reminding, setReminding] = useState<Reminder | null>(null)
  return (
    <>
    {detail.subscriptions.length ? (
      <Section title="Subscriptions" action={<Button size="sm" variant="ghost" asChild><Link href="/billing?tab=subscriptions">Manage</Link></Button>}>
        <ul className="divide-y divide-hairline rounded-lg border border-hairline text-sm">
          {detail.subscriptions.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="truncate font-medium">{s.description}</div>
                <div className="text-xs text-muted-foreground">
                  {[s.method === "stripe" ? "Card" : s.method === "bank" ? "Bank transfer" : "Paid another way",
                    s.status === "active" && s.next_due_on ? `next payment ${formatDay(s.next_due_on)}` : null].filter(Boolean).join(" · ")}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="font-medium">{formatMoney(s.amount_pence, s.currency)}<span className="font-normal text-muted-foreground"> / {INTERVAL_NOUN[s.billing_interval as Interval] ?? s.billing_interval}</span></span>
                <span className={s.status === "active" ? "text-xs text-emerald-700 dark:text-emerald-400" : s.status === "past_due" ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
                  {SUBSCRIPTION_STATUS[s.status] ?? s.status}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </Section>
    ) : null}
    <Section
      title="Payments"
      action={<Button size="sm" variant="outline" asChild><Link href={`/billing?new=1&client=${detail.client.id}`}>Request payment</Link></Button>}
    >
      {detail.invoices.length ? (
        <ul className="divide-y divide-hairline rounded-lg border border-hairline text-sm">
          {detail.invoices.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-2.5">
              <div className="min-w-40 flex-1">
                <div className="truncate font-medium">{i.description}</div>
                <div className="text-xs text-muted-foreground">{[formatDay(i.created_at, detail.timezone), i.transferSent && i.reminder ? "Transfer sent" : null, i.reminder?.last].filter(Boolean).join(" · ")}</div>
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-3">
                <span className="font-medium">{formatMoney(i.amount_pence, i.currency)}</span>
                <span className={i.status === "paid" ? "text-xs text-emerald-700 dark:text-emerald-400" : i.status === "failed" ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
                  {INVOICE_STATUS[i.status] ?? i.status}
                </span>
                {i.reminder ? <RemindButton reminder={i.reminder} onClick={() => setReminding(i.reminder)} /> : null}
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty icon={Receipt}>No payments yet</Empty>}
    </Section>
    {reminding ? <RemindDialog reminder={reminding} onClose={() => setReminding(null)} /> : null}
    </>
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
