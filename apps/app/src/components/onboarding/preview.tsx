import { StatusPill } from "@/components/clients/status-pill"
import { ArrowRight, CreditCard, House, IdCard, Inbox, CalendarDays, Blocks, Dumbbell, LibraryBig, Salad, Users, Plus, Activity, Flame, Footprints, Leaf } from "lucide-react"
import { PracticeLogo } from "@practice/brand/logo"
import { WorkspaceMark } from "@/components/shell/workspace-menu"
import { LIGHT_ICONS, NUTRITION_APPS, TRAINING_APPS, isSoon } from "@/lib/clients"
import { TINTED, initials, tint } from "@/lib/format"
import { coachesNutrition, coachesTraining, type Offer, type Offers } from "@/lib/offers"
import { SupplementIcon } from "@/components/supplements/supplement-icon"
import type { StepKey } from "@/lib/onboarding"
import { SourceIcon } from "@/components/clients/import-parts"
import type { FoundClient } from "@/lib/switching/read-clients"
import type { Source } from "@/lib/switching/sources"
import { cn } from "@/lib/utils"

type App = { value: string; label: string; icon: string | null }
type Props = { step: StepKey; name: string; handle: string; photo: string | null; offers: Offers; apps: App[]; client: string; /** The app they're moving from, and who we found in it. */ from: Source | null; clients: FoundClient[] | null }

/** The practice taking shape from their answers. Only a picture: everything in it is said in the form too. */
export function Preview(p: Props) {
  return (
    <div aria-hidden className="relative flex h-full items-center justify-center overflow-hidden rounded-[16px] bg-background bg-[radial-gradient(circle_at_1px_1px,color-mix(in_srgb,var(--foreground)_9%,transparent)_1px,transparent_0)] bg-[length:18px_18px] shadow-pane select-none">
      <div key={p.step === "practice" ? "phone" : p.step === "apps" ? "apps" : "window"} className="flex w-full animate-in justify-center px-10 duration-500 fade-in zoom-in-95 motion-reduce:animate-none">
        {p.step === "practice" ? <Phone {...p} /> : p.step === "apps" ? <Apps {...p} /> : <Window {...p} />}
      </div>
    </div>
  )
}

const Bar = ({ className }: { className?: string }) => <span className={cn("block h-2 rounded-full bg-foreground/8", className)} />
const name = (v: string) => v.trim() || "Your practice"

/** Step 1: their profile page on a client's phone. */
function Phone({ name: n, handle, photo }: Props) {
  return (
    <div className="w-[290px] rounded-[44px] border border-border bg-background p-2 shadow-card">
      <div className="overflow-hidden rounded-[36px] border border-hairline">
        <div className="flex items-center justify-between px-6 pt-3 pb-2 text-xs font-semibold"><span>9:41</span><span className="h-5 w-20 rounded-full bg-foreground dark:bg-sidebar dark:ring-1 dark:ring-white/6" /><span className="w-7" /></div>
        <div className="mx-3 flex items-center justify-center gap-1.5 truncate rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">
          <PracticeLogo className="h-2.5 w-auto shrink-0 text-foreground" /><span className="truncate">ourpractice.co/<span className="text-foreground">{handle || "you"}</span></span>
        </div>
        <div className="mt-3 h-24 border-y border-hairline bg-muted bg-[linear-gradient(color-mix(in_srgb,var(--foreground)_5%,transparent)_1px,transparent_1px),linear-gradient(90deg,color-mix(in_srgb,var(--foreground)_5%,transparent)_1px,transparent_1px)] bg-[length:16px_16px]" />
        <div className="px-5 pb-6">
          <WorkspaceMark ws={{ name: name(n), logoUrl: photo }} className="-mt-9 size-[72px] rounded-full text-xl ring-4 ring-background" />
          <div className="mt-3 text-lg leading-snug font-semibold tracking-tight break-words">{name(n)}</div>
          <Bar className="mt-3 w-full" /><Bar className="mt-2 w-2/3" />
          <div className="mt-5 grid gap-2">
            {["w-24", "w-20"].map((w) => <div key={w} className="flex items-center justify-between rounded-xl border border-hairline p-3"><Bar className={w} /><Bar className="w-8" /></div>)}
          </div>
          <div className="mt-4 rounded-xl bg-primary py-2.5 text-center text-sm font-medium text-primary-foreground">Work with me</div>
        </div>
      </div>
    </div>
  )
}

const PLANS = {
  training: { icon: Dumbbell, title: "Upper body A", sub: "Training plan", rows: [["Bench press", "4 × 6"], ["Bent-over row", "4 × 8"], ["Shoulder press", "3 × 10"]], apps: TRAINING_APPS },
  nutrition: { icon: Salad, title: "Lean gain", sub: "Nutrition plan", rows: [["Calories", "2,100"], ["Protein", "160g"], ["Carbs", "210g"]], apps: NUTRITION_APPS },
} as const

/** Step 3: each kind of plan they write, going to the apps they picked for it. */
function Apps({ offers, apps }: Props) {
  const kinds = [coachesTraining(offers) ? PLANS.training : null, coachesNutrition(offers) ? PLANS.nutrition : null].filter((k) => k !== null)
  return (
    <div className={cn("grid w-full gap-5", kinds.length > 1 ? "max-w-[620px] grid-cols-2" : "max-w-[360px]")}>
      {kinds.map((k) => {
        // An empty place for each app they could add.
        const slots = k.apps.filter((a) => a.icon && !isSoon(a)).length
        const icons = apps.filter((a) => k.apps.some((x) => x.value === a.value))
        return (
          <div key={k.sub} className="flex min-w-0 flex-col items-center">
            <div className="w-full rounded-2xl bg-background p-5 shadow-card ring-1 ring-hairline">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-foreground text-background"><k.icon className="size-5" /></span>
                <div className="min-w-0"><div className="truncate font-semibold">{k.title}</div><div className="text-xs text-muted-foreground">{k.sub}</div></div>
              </div>
              <ul className="mt-4 divide-y divide-hairline text-sm">
                {k.rows.map(([a, b]) => <li key={a} className="flex justify-between gap-2 py-2"><span className="truncate">{a}</span><span className="shrink-0 text-muted-foreground tabular-nums">{b}</span></li>)}
              </ul>
            </div>
            {/* Practice is always there; any other apps join it. */}
            <span className="h-9 border-l-2 border-dashed border-foreground/20" />
            <div className="flex min-h-[68px] max-w-full items-center justify-center gap-2 rounded-2xl bg-background p-2.5 shadow-card ring-1 ring-hairline">
              <img src="/icons/practice-dark.svg" alt="" className="size-12 min-w-0 rounded-xl" />
              {icons.map((a) => (
                <img key={a.value} src={a.icon!} alt="" className={cn("size-12 min-w-0 animate-in rounded-xl duration-300 zoom-in-50 motion-reduce:animate-none", LIGHT_ICONS.has(a.icon!) && "border border-black/10")} />
              ))}
              {/* Room for more: each app picked takes one of these. */}
              {Array.from({ length: Math.max(0, slots - icons.length) }, (_, i) => (
                <span key={i} className="grid size-12 shrink-0 place-items-center rounded-xl border-[1.5px] border-dashed border-foreground/20 text-foreground/30"><Plus className="size-4" /></span>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

const PART = "grid transition-[grid-template-rows,opacity] duration-300 motion-reduce:transition-none"
const Fold = ({ on, children }: { on: boolean; children: React.ReactNode }) => <div className={cn(PART, on ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0")}><div className="overflow-hidden">{children}</div></div>
const Line = ({ icon, name, note }: { icon: React.ReactNode; name: string; note: string }) => (
  <div className="flex h-10 items-center gap-3 border-t border-hairline px-4 text-[13px]"><span className="grid w-5 shrink-0 place-items-center text-muted-foreground">{icon}</span><span className="min-w-0 flex-1 truncate font-medium">{name}</span><span className="shrink-0 text-muted-foreground tabular-nums">{note}</span></div>
)

/** Step 2: what a client of theirs would be given, a part at a time as it's ticked. */
function WhatTheyCoach({ offers }: { offers: Offers }) {
  const has = (o: Offer) => offers.includes(o)
  return (
    <div className="p-5">
      {!offers.length ? <p className="pt-32 text-center text-sm text-muted-foreground">Tick what you coach to see it here</p> : null}
      <Fold on={coachesTraining(offers)}>
        <div className="mb-3 rounded-xl border border-hairline">
          <p className="flex items-center gap-2 px-4 py-3 text-sm font-semibold"><Activity className="size-4" />Training plan</p>
          <Fold on={has("strength")}><Line icon={<Dumbbell className="size-4" />} name="Upper body" note="5 exercises" /></Fold>
          <Fold on={has("conditioning")}><Line icon={<Footprints className="size-4" />} name="6 × 400 m" note="40 min" /></Fold>
          <Fold on={has("strength")}><Line icon={<Dumbbell className="size-4" />} name="Lower body" note="6 exercises" /></Fold>
        </div>
      </Fold>
      <Fold on={coachesNutrition(offers)}>
        <div className="rounded-xl border border-hairline">
          <p className="flex items-center gap-2 px-4 py-3 text-sm font-semibold"><Salad className="size-4" />Nutrition plan</p>
          <Fold on={has("macros")}><Line icon={<Flame className="size-4" />} name="2,100 kcal" note="160g protein" /></Fold>
          <Fold on={has("detail")}><Line icon={<Leaf className="size-4" />} name="Iron and fibre" note="Meal ideas" /></Fold>
          <Fold on={has("supplements")}><Line icon={<SupplementIcon id="creatine" className="size-5" />} name="Creatine" note="5 g a day" /></Fold>
        </div>
      </Fold>
    </div>
  )
}

/** Every other step: the app itself, with their name, the menu they'll have and their first client. */
function Window({ step, name: n, photo, offers, apps, client, from, clients }: Props) {
  const nav = [
    { icon: House, label: "Home" }, { icon: Inbox, label: "Inbox" }, { icon: CalendarDays, label: "Calendar" }, { icon: Users, label: "Clients" },
    { icon: Activity, label: "Training", off: !coachesTraining(offers), hot: true }, { icon: Salad, label: "Nutrition", off: !coachesNutrition(offers), hot: true },
    { icon: LibraryBig, label: "Content" }, { icon: Blocks, label: "Apps" }, { icon: IdCard, label: "Profile" }, { icon: CreditCard, label: "Billing" },
  ]
  const active = "Clients"
  const who = client.trim()
  return (
    <div className="flex h-[440px] w-full max-w-[620px] overflow-hidden rounded-2xl bg-sidebar p-1.5 shadow-card ring-1 ring-border">
      <div className="w-[168px] shrink-0 p-2">
        <div className="flex items-center gap-2 px-1"><WorkspaceMark ws={{ name: name(n), logoUrl: photo }} className="size-7 rounded-lg text-[10px]" /><span className="truncate text-[13px] font-semibold">{name(n)}</span></div>
        <ul className="mt-4">
          {nav.map((i) => (
            // Folds away rather than vanishing, so it's clear what choosing did.
            <li key={i.label} className={cn("grid transition-[grid-template-rows,opacity] duration-300", i.off ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]")}>
              <div className="overflow-hidden">
                <div className={cn("mb-0.5 flex h-8 items-center gap-2 rounded-lg px-2 text-[13px] font-medium", i.label === active ? "bg-background shadow-[inset_0_0_0_1px_var(--hairline)]" : step === "coaching" && i.hot ? "bg-foreground/[.07] text-foreground" : "text-muted-foreground")}>
                  <i.icon className="size-4 shrink-0" />{i.label}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="min-w-0 flex-1 rounded-xl bg-background shadow-pane">
        <div className="flex h-[49px] items-center justify-between border-b border-hairline px-5 text-sm font-semibold">
          {step === "coaching" ? "Your client’s plans" : active}
          {step === "switch" && from ? (
            <span key={from.key} className="flex animate-in items-center gap-2 text-xs font-normal text-muted-foreground duration-300 fade-in motion-reduce:animate-none">
              <SourceIcon source={from} className="size-6 rounded-md text-[10px]" />
              <ArrowRight className="size-3.5" />
              <img src="/icons/practice-dark.svg" alt="" className="size-6 rounded-md dark:ring-1 dark:ring-white/10" />
            </span>
          ) : null}
        </div>
        {step === "coaching" ? (
          <WhatTheyCoach offers={offers} />
        ) : clients ? (
          // Everyone they're bringing, arriving one after another.
          <ul className="divide-y divide-hairline px-5">
            {clients.slice(0, clients.length > 6 ? 5 : 6).map((c, i) => (
              <li key={`${c.name}-${i}`} style={{ animationDelay: `${i * 70}ms` }} className="flex h-[62px] animate-in items-center gap-3 fill-mode-backwards duration-300 fade-in slide-in-from-bottom-1 motion-reduce:animate-none">
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold", TINTED)} style={tint(c.name)}>{initials(c.name)}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
                <StatusPill status={c.status} />
              </li>
            ))}
            {clients.length > 6 ? <li className="flex h-[62px] items-center text-sm text-muted-foreground">and {clients.length - 5} more</li> : null}
          </ul>
        ) : (
          <ul className="divide-y divide-hairline px-5">
            <li className="flex h-16 items-center gap-3">
              {who ? <span className={cn("grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold", TINTED)} style={tint(who)}>{initials(who)}</span> : <span className="size-9 shrink-0 rounded-full border border-dashed border-foreground/25" />}
              <span className={cn("min-w-0 flex-1 truncate text-sm font-medium", !who && "text-muted-foreground")}>{who || "Your first client"}</span>
              <span className="flex -space-x-1">{apps.slice(0, 3).map((a) => <img key={a.value} src={a.icon!} alt="" className="size-6 rounded-md ring-2 ring-background" />)}</span>
            </li>
            {["w-28", "w-20", "w-24"].map((w) => <li key={w} className="flex h-16 items-center gap-3 opacity-60"><span className="size-9 rounded-full bg-foreground/6" /><Bar className={w} /></li>)}
          </ul>
        )}
      </div>
    </div>
  )
}
