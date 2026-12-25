"use client"

import Link from "next/link"
import { ArrowRight, Check, Dumbbell, Salad, X } from "lucide-react"
import { FILL } from "@/components/training/plan-balance"
import { Button } from "@/components/ui/button"
import { DOTTED_PAPER } from "@/lib/paper"
import { useHidden } from "@/lib/use-hidden"
import { cn } from "@/lib/utils"

type Kind = "training" | "nutrition"
type App = { name: string; icon: string }

const PRACTICE: App = { name: "Practice", icon: "/icons/practice-dark.svg" }
const COPY: Record<Kind, { title: string; body: string; now: App[]; soon: App[] }> = {
  training: {
    title: "Write it here, they train with it on their phone",
    body: "Every plan you build goes to your client, set by set, in the app they use at the gym.",
    now: [PRACTICE, { name: "Strong", icon: "/icons/strong.png" }],
    soon: [{ name: "Hevy", icon: "/icons/hevy.png" }, { name: "Garmin", icon: "/icons/garmin.png" }],
  },
  nutrition: {
    title: "Set it here, they follow it on their phone",
    body: "The targets you set show up on your client’s phone, right where they log their food.",
    now: [PRACTICE],
    soon: [{ name: "MyFitnessPal", icon: "/icons/myfitnesspal.png" }, { name: "MacroFactor", icon: "/icons/macrofactor.png" }, { name: "Cronometer", icon: "/icons/cronometer.png" }, { name: "Macro", icon: "/icons/usemacro.png" }],
  },
}

/** At the top of Training and Nutrition: what the coach writes, arriving on their client's phone. They can hide it. */
export function AppsCallout({ kind }: { kind: Kind }) {
  const { shown, hide } = useHidden(`practice:apps-callout-hidden:${kind}`)
  if (!shown) return null
  const c = COPY[kind]
  return (
    <section className={cn("@container relative overflow-hidden rounded-2xl border border-hairline", DOTTED_PAPER)}>
      {/* By its own width, as the sidebar can take a lot of the window's. */}
      <div className="flex flex-col @min-[46rem]:flex-row @min-[46rem]:items-stretch">
        <div className="flex min-w-0 flex-1 flex-col items-start justify-center p-5 pr-12 sm:p-6 sm:pr-12 @min-[46rem]:pr-4">
          <h2 className="text-[17px] leading-snug font-semibold tracking-tight text-balance">{c.title}</h2>
          <p className="mt-1.5 max-w-md text-sm text-pretty text-muted-foreground">{c.body}</p>
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
            <Apps label="Works now" apps={c.now} />
            <Apps label="Coming soon" apps={c.soon} dim />
          </dl>
          <Button asChild size="sm" variant="outline" className="mt-5"><Link href={`/apps?tab=${kind}`}>See all apps <ArrowRight /></Link></Button>
        </div>
        <Delivery kind={kind} />
      </div>
      <button type="button" onClick={hide} aria-label="Hide this" className="absolute top-2 right-2 grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-foreground/5 hover:text-foreground">
        <X className="size-4" />
      </button>
    </section>
  )
}

function Apps({ label, apps, dim }: { label: string; apps: App[]; dim?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1.5 flex gap-1.5">
        {apps.map((a) => <img key={a.name} src={a.icon} alt={a.name} title={a.name} className={cn("size-7 rounded-[8px] bg-white ring-1 ring-black/10 dark:ring-white/15", dim && "opacity-60")} />)}
      </dd>
    </div>
  )
}

const LIFTS = [["Bench press", "3 × 8"], ["Seated row", "3 × 10"], ["Lunges", "3 × 12"]] as const
const MACROS = [["Protein", "150g", FILL.push, 78], ["Carbs", "230g", FILL.pull, 60], ["Fat", "70g", FILL.legs, 44]] as const

/** The coach's plan, a line, and the same plan on the client's phones: the point is that all three say the same thing. */
function Delivery({ kind }: { kind: Kind }) {
  const [front, back] = kind === "training" ? [COPY.training.now[0], COPY.training.now[1]] : [COPY.nutrition.now[0], COPY.nutrition.soon[0]]
  const Icon = kind === "training" ? Dumbbell : Salad
  return (
    <div aria-hidden className="flex h-[196px] shrink-0 items-start justify-center overflow-hidden px-5 select-none @min-[46rem]:h-auto @min-[46rem]:min-h-[220px] @min-[46rem]:w-[400px] @min-[46rem]:pr-10 @min-[46rem]:pl-0">
      <div className="mt-7 w-[150px] shrink-0 rounded-xl border border-hairline bg-background p-3 shadow-card @min-[46rem]:mt-14">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold"><span className="grid size-5 place-items-center rounded-md bg-foreground text-background"><Icon className="size-3" /></span>{kind === "training" ? "Upper body" : "Daily targets"}</p>
        <Plan kind={kind} className="mt-2.5" />
      </div>
      <span className="mt-[84px] flex min-w-4 flex-1 items-center text-foreground/35 @min-[46rem]:mt-[112px]"><span className="flex-1 border-t-2 border-dashed border-current" /><ArrowRight className="-ml-1 size-4 shrink-0" /></span>
      <div className="relative h-full w-[178px] shrink-0">
        <Phone app={back} kind={kind} behind className="absolute top-9 right-0 opacity-90 @min-[46rem]:top-14" />
        <Phone app={front} kind={kind} started className="absolute top-4 left-1 @min-[46rem]:top-7" />
      </div>
    </div>
  )
}

function Plan({ kind, started, className }: { kind: Kind; started?: boolean; className?: string }) {
  return (
    <ul className={cn("grid gap-2 text-[10px] leading-none", className)}>
      {kind === "training"
        ? LIFTS.map(([name, sets], i) => (
          <li key={name} className="flex items-center justify-between gap-1">
            <span className="truncate leading-tight">{name}</span>
            {started && !i ? <span className="grid size-3.5 shrink-0 place-items-center rounded-full bg-success text-white"><Check className="size-2.5" strokeWidth={3.5} /></span> : <span className="shrink-0 text-muted-foreground tabular-nums">{sets}</span>}
          </li>
        ))
        : MACROS.map(([name, g, fill, share]) => (
          <li key={name}>
            <span className="flex justify-between"><span>{name}</span><span className="text-muted-foreground tabular-nums">{g}</span></span>
            <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-muted"><span className={cn("block h-full rounded-full", fill)} style={{ width: `${started ? share : 100}%` }} /></span>
          </li>
        ))}
    </ul>
  )
}

/** Runs off the bottom of the callout. */
function Phone({ app, kind, started, behind, className }: { app: App; kind: Kind; started?: boolean; /** Half hidden, so its app goes on the side that shows. */ behind?: boolean; className?: string }) {
  return (
    <div className={cn("h-[260px] w-[118px] rounded-[22px] bg-[#1d1c1a] p-[5px] shadow-[0_10px_30px_-8px_rgba(0,0,0,.35)] ring-1 ring-black/10 dark:bg-[#4a4742] dark:ring-white/10", className)}>
      <div className="h-full rounded-[17px] bg-background px-2.5 pt-2">
        <span className="mx-auto block h-[9px] w-8 rounded-full bg-[#1d1c1a] dark:bg-[#4a4742]" />
        <p className={cn("mt-2.5 flex items-center gap-1.5 text-[10px] font-semibold", behind && "justify-end")}><img src={app.icon} alt="" className="size-[18px] shrink-0 rounded-[5px] bg-white ring-1 ring-black/10 dark:ring-white/15" />{behind ? null : <span className="truncate">{app.name}</span>}</p>
        <p className={cn("mt-2.5 text-[11px] leading-tight font-semibold", behind && "invisible")}>{kind === "training" ? "Upper body" : "Today"}</p>
        <Plan kind={kind} started={started} className="mt-2.5" />
      </div>
    </div>
  )
}
