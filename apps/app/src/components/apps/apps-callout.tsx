"use client"

import Link from "next/link"
import { Activity, ArrowRight, Dumbbell, Footprints, Pill, Salad, X } from "lucide-react"
import { OtherPhone, PRACTICE, PracticePhone, Watch, type PhoneApp as App } from "@/components/apps/phones"
import { SupplementIcon } from "@/components/supplements/supplement-icon"
import { FILL } from "@/components/training/plan-balance"
import { Button } from "@/components/ui/button"
import { coachesFood, type Area, type Offers } from "@/lib/offers"
import { HIDDEN_CALLOUT } from "@/lib/layout-hints"
import { DOTTED_PAPER } from "@/lib/paper"
import { useHidden } from "@/lib/use-hidden"
import { cn } from "@/lib/utils"

type Kind = "strength" | "conditioning" | "training" | "nutrition" | "supplements"

const STRONG = { name: "Strong", icon: "/icons/strong.png" }, HEVY = { name: "Hevy", icon: "/icons/hevy.png" }, GARMIN = { name: "Garmin", icon: "/icons/garmin.png" }
const COPY: Record<Kind, { title: string; body: string; now: App[]; soon: App[] }> = {
  strength: { title: "Write it here, they train with it on their phone", body: "Every plan you build goes to your client, set by set, in the app they use at the gym.", now: [PRACTICE, STRONG], soon: [HEVY] },
  conditioning: { title: "Set the session here, they follow it as they go", body: "Runs, rides and swims go to your client’s phone, a step at a time, and soon to their watch too.", now: [PRACTICE], soon: [GARMIN] },
  training: { title: "Write it here, they train with it on their phone", body: "Workouts and runs go in one plan and reach your client on one link, set by set or a step at a time.", now: [PRACTICE, STRONG], soon: [HEVY, GARMIN] },
  nutrition: {
    title: "Set it here, they follow it on their phone",
    body: "Your targets show up on your client’s phone, right where they log what they eat.",
    now: [PRACTICE],
    soon: [{ name: "MyFitnessPal", icon: "/icons/myfitnesspal.png" }, { name: "MacroFactor", icon: "/icons/macrofactor.png" }, { name: "Cronometer", icon: "/icons/cronometer.png" }, { name: "Macro", icon: "/icons/usemacro.png" }],
  },
  supplements: { title: "Set it here, they see it on their phone", body: "What to take, how much and when, on one link. They can tell you how they’re getting on.", now: [PRACTICE], soon: [] },
}
const kindOf = (area: Area, o: Offers): Kind => {
  if (area === "nutrition") return coachesFood(o) ? "nutrition" : "supplements"
  return !o.includes("conditioning") ? "strength" : o.includes("strength") ? "training" : "conditioning"
}

/** At the top of Training and Nutrition: what the coach writes, arriving on their client's phone. It shows what they coach, and they can hide it. */
export function AppsCallout({ area, offers }: { area: Area; offers: Offers }) {
  const { shown, hide } = useHidden(`${HIDDEN_CALLOUT}${area}`)
  if (!shown) return null
  const kind = kindOf(area, offers)
  const c = COPY[kind]
  const supplements = offers.includes("supplements")
  return (
    <section className={cn("@container relative overflow-hidden rounded-2xl border border-hairline", DOTTED_PAPER)}>
      {/* By its own width, as the sidebar can take a lot of the window's. */}
      <div className="flex flex-col @min-[46rem]:flex-row @min-[46rem]:items-stretch">
        <div className="flex min-w-0 flex-1 flex-col items-start justify-center p-5 pr-12 sm:p-6 sm:pr-12 @min-[46rem]:pr-4">
          <h2 className="text-[17px] leading-snug font-semibold tracking-tight text-balance">{c.title}</h2>
          <p className="mt-1.5 max-w-md text-sm text-pretty text-muted-foreground">{kind === "nutrition" && supplements ? "Food, targets and supplements all show up on your client’s phone, right where they log what they eat." : c.body}</p>
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
            <Apps label="Works now" apps={c.now} />
            {c.soon.length ? <Apps label="Coming soon" apps={c.soon} dim /> : null}
          </dl>
          <Button asChild size="sm" variant="outline" className="mt-5"><Link href={`/apps?tab=${area}`}>See all apps <ArrowRight /></Link></Button>
        </div>
        <Delivery kind={kind} supplements={supplements} />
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
const STEPS = [["Warm up", "10 min"], ["6 × 400 m", "Hard"], ["Cool down", "10 min"]] as const
const MACROS = [["Protein", "150g", FILL.push], ["Carbs", "230g", FILL.pull], ["Fat", "70g", FILL.legs]] as const
const WEEK = [["Upper body", Dumbbell], ["400s", Footprints], ["Lower body", Dumbbell]] as const
const TAKE = [["creatine", "Creatine", "5 g"], ["vitamin-d", "Vitamin D", "10 µg"], ["omega-3", "Omega-3", "1 g"]] as const
const PLANS = {
  training: { name: "Run and lift", icon: Activity, screen: "workout", other: [] },
  supplements: { name: "Everyday", icon: Pill, screen: "supplements", other: [] },
  strength: { name: "Upper body", icon: Dumbbell, screen: "workout", other: LIFTS.map((l) => l[1]) },
  conditioning: { name: "400s", icon: Footprints, screen: "session", other: [] },
  nutrition: { name: "Nutrition plan", icon: Salad, screen: "diary", other: MACROS.map((m) => m[1]) },
} as const

/** The coach's plan, a line, and the same plan on their client's phone, in Practice and in another app. */
function Delivery({ kind, supplements }: { kind: Kind; supplements: boolean }) {
  const { name, icon: Icon, screen, other } = PLANS[kind]
  const back = COPY[kind].now[1] ?? COPY[kind].soon[0]
  // Supplements make its card taller, so it starts higher than the others, but still lower than the middle.
  const tall = kind === "nutrition" && supplements
  return (
    <div aria-hidden className={cn("flex shrink-0 items-start justify-center overflow-hidden px-5 select-none @min-[46rem]:h-auto @min-[46rem]:min-h-[220px] @min-[46rem]:w-[400px] @min-[46rem]:pr-10 @min-[46rem]:pl-0", tall ? "h-[226px]" : "h-[196px]")}>
      <div className={cn("mt-7 w-[132px] @min-[46rem]:w-[150px] shrink-0 rounded-xl border border-hairline bg-background p-3 shadow-card", tall ? "@min-[46rem]:mt-[42px]" : "@min-[46rem]:mt-14")}>
        <p className="flex items-center gap-1.5 text-[11px] font-semibold"><span className="grid size-5 place-items-center rounded-md bg-foreground text-background"><Icon className="size-3" /></span>{name}</p>
        <Plan kind={kind} supplements={supplements} />
      </div>
      <span className={cn("flex min-w-4 flex-1 items-center text-foreground/35", tall ? "mt-[104px] @min-[46rem]:mt-[118px]" : "mt-[84px] @min-[46rem]:mt-[112px]")}><span className="flex-1 border-t-2 border-dashed border-current" /><ArrowRight className="-ml-1 size-4 shrink-0" /></span>
      <div className="relative h-full w-[178px] shrink-0">
        {kind === "supplements" ? null : kind === "conditioning" || kind === "training" ? <Watch className="absolute top-[60px] -right-3 @min-[46rem]:top-[90px] @min-[46rem]:-right-5" /> : <OtherPhone app={back} rows={other} className="absolute top-9 right-0 opacity-90 @min-[46rem]:top-14" />}
        <PracticePhone screen={screen} className="absolute top-4 left-1 @min-[46rem]:top-7" />
      </div>
    </div>
  )
}

/** What the coach wrote. */
function Plan({ kind, supplements }: { kind: Kind; supplements: boolean }) {
  return (
    <ul className="mt-2.5 grid gap-2 text-[10px] leading-none">
      {kind === "nutrition" ? (
        <>
          {MACROS.map(([name, g, fill]) => <li key={name}><span className="flex justify-between"><span>{name}</span><span className="text-muted-foreground tabular-nums">{g}</span></span><span className={cn("mt-1.5 block h-1 rounded-full", fill)} /></li>)}
          {supplements ? <li className="flex items-center gap-1.5 border-t border-hairline pt-2"><SupplementIcon id="vitamin-d" className="size-5" /><span className="flex-1 whitespace-nowrap">Vitamin D</span><span className="text-muted-foreground">Daily</span></li> : null}
        </>
      ) : kind === "supplements" ? TAKE.map(([id, name, dose]) => <li key={id} className="flex items-center gap-1.5"><SupplementIcon id={id} className="size-5" /><span className="flex-1 whitespace-nowrap">{name}</span><span className="text-muted-foreground tabular-nums">{dose}</span></li>)
        : kind === "training" ? WEEK.map(([name, Icon]) => <li key={name} className="flex items-center gap-1.5"><Icon className="size-3 shrink-0 text-muted-foreground" /><span className="truncate leading-tight">{name}</span></li>)
          : (kind === "strength" ? LIFTS : STEPS).map(([name, sets]) => <li key={name} className="flex items-center justify-between gap-1"><span className="truncate leading-tight">{name}</span><span className="shrink-0 text-muted-foreground tabular-nums">{sets}</span></li>)}
    </ul>
  )
}
