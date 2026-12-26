import { ArrowRight, Check, ChevronLeft, ChevronRight, Clock, Plus, X } from "lucide-react"
import { EFFORT_FILL, SessionShape } from "@/components/conditioning/session-bits"
import { SupplementIcon } from "@/components/supplements/supplement-icon"
import { ExerciseFigure } from "@/components/training/exercise-figure"
import type { Session } from "@/lib/conditioning"
import { poseByName } from "@/lib/exercises/figure"
import { cn } from "@/lib/utils"

/*
 * Small phones showing what clients really get: the workout player, following a run, and the food diary. Used
 * everywhere we picture them (the callouts on Training and Nutrition, and the Apps page), so when one of those screens
 * changes, change it here. The website has its own drawing of the player (.dest--player in apps/site).
 */

export type Screen = "workout" | "session" | "diary" | "meals" | "supplements"
export type PhoneApp = { name: string; icon: string }
export const PRACTICE: PhoneApp = { name: "Practice", icon: "/icons/practice-dark.svg" }

/** Made to run off the bottom of whatever it's in. In the coach's light or dark, as clients get theirs. */
export function Phone({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("h-[260px] w-[122px] rounded-[23px] bg-[#1d1c1a] p-[5px] shadow-[0_10px_30px_-8px_rgba(0,0,0,.35)] ring-1 ring-black/10 dark:bg-[#4a4742] dark:ring-white/10", className)}>
      <div className="h-full overflow-hidden rounded-[18px] bg-background px-2 pt-2 leading-none">
        <span className="mx-auto block h-[9px] w-8 rounded-full bg-[#1d1c1a] dark:bg-[#4a4742]" />
        {children}
      </div>
    </div>
  )
}

export function PracticePhone({ screen, className }: { screen: Screen; className?: string }) {
  return <Phone className={className}>{screen === "workout" ? <Workout /> : screen === "session" ? <Run /> : screen === "diary" ? <Diary /> : screen === "supplements" ? <Supplements /> : <Meals />}</Phone>
}

/** Another app with the same plan in it. Half hidden behind ours, so everything sits on the side that shows. */
export function OtherPhone({ app, rows, className }: { app: PhoneApp; rows: readonly string[]; className?: string }) {
  return (
    <Phone className={className}>
      <img src={app.icon} alt="" className="mt-2.5 ml-auto size-[18px] rounded-[5px] bg-white ring-1 ring-black/10 dark:ring-white/15" />
      <ul className="mt-6 grid gap-2.5 text-right text-[9px] text-muted-foreground tabular-nums">{rows.map((r) => <li key={r}>{r}</li>)}</ul>
    </Phone>
  )
}

function Top({ title, time }: { title: string; time: string }) {
  return (
    <div className="mt-2 flex items-center justify-between">
      <X className="size-2.5" />
      <div className="text-center"><p className="text-[8px] font-semibold">{title}</p><p className="mt-[3px] flex items-center justify-center gap-0.5 text-[6.5px] text-muted-foreground tabular-nums"><Clock className="size-[7px]" />{time}</p></div>
      <span className="text-[7px] font-medium">Finish</span>
    </div>
  )
}

const BENCH = { name: "Bench Press", muscle: "chest", category: null, equipment: "barbell" } as const
const SETS = [["60 × 8", "60", "8", true], ["60 × 8", "60", "8", true], ["60 × 7", "60", "8", false]] as const

function Workout() {
  return (
    <>
      <Top title="Upper body" time="6:10" />
      <div className="mt-2 flex gap-[3px]">{[66, 0, 0].map((p, i) => <span key={i} className="h-[3px] flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-foreground" style={{ width: `${p}%` }} /></span>)}</div>
      <div className="mt-2.5 flex items-center gap-1.5">
        <ExerciseFigure exercise={BENCH} pose={poseByName(BENCH.name) ?? undefined} className="size-7 rounded-[7px]" />
        <div className="min-w-0"><p className="text-[6px] text-muted-foreground">Exercise 1 of 3</p><p className="mt-[3px] text-[9.5px] font-semibold tracking-tight whitespace-nowrap">Bench press</p><p className="mt-[3px] text-[6.5px] text-muted-foreground">3 × 8 · 60 kg</p></div>
      </div>
      <ul className="mt-2.5 -mx-0.5 grid gap-[3px] tabular-nums">
        {SETS.map(([last, kg, reps, done], i) => (
          <li key={i} className={cn("grid grid-cols-[8px_minmax(0,1fr)_21px_21px_16px] items-center gap-[3px] rounded-[7px] p-[2px]", done && "bg-emerald-50 dark:bg-emerald-950/40")}>
            <span className="text-center text-[6.5px] font-semibold text-muted-foreground">{i + 1}</span>
            <span className="text-[6.5px] whitespace-nowrap text-muted-foreground">{last}</span>
            {[kg, reps].map((v, j) => <span key={j} className={cn("grid h-4 place-items-center rounded-[5px] text-[8px] font-medium", !done && "bg-muted", !done && j === 1 && "font-normal text-muted-foreground")}>{v}</span>)}
            <span className={cn("grid size-4 place-items-center rounded-[5px]", done ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground")}><Check className="size-2.5" strokeWidth={2.5} /></span>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex items-center justify-center gap-0.5 text-[7px] font-medium text-muted-foreground"><Plus className="size-2" />Add a set</p>
      <div className="mt-2 flex items-center justify-between rounded-lg border border-hairline p-1.5"><div><p className="text-[6px] text-muted-foreground">Next</p><p className="mt-[3px] text-[8px] font-medium">Seated row</p></div><ChevronRight className="size-2.5 text-muted-foreground" /></div>
    </>
  )
}

const step = (amount: string, unit: "min" | "m" | "sec", effort: "easy" | "hard") => ({ amount, unit, effort, target: "" })
const INTERVALS: Session = { sport: "run", note: "", blocks: [{ times: 1, steps: [step("10", "min", "easy")] }, { times: 6, steps: [step("400", "m", "hard"), step("90", "sec", "easy")] }, { times: 1, steps: [step("10", "min", "easy")] }] }

function Run() {
  return (
    <>
      <Top title="400s" time="17:42" />
      <div className="mt-5 text-center">
        <p className="flex items-center justify-center gap-1 text-[9px] font-semibold"><span className={cn("size-1.5 rounded-full", EFFORT_FILL.hard)} />Hard</p>
        <p className="mt-2 text-[27px] font-semibold tracking-tight tabular-nums">400 m</p>
        <p className="mt-1.5 text-[10px] text-muted-foreground tabular-nums">0:52</p>
        <p className="mt-2.5 text-[8px] font-medium">5K pace</p>
        <p className="mt-2 text-[7px] text-muted-foreground">Repeat 3 of 6</p>
      </div>
      <SessionShape session={INTERVALS} at={5} className="mt-3.5 h-6" />
      <p className="mt-1.5 text-center text-[7px] text-muted-foreground">Next: 90 sec easy</p>
      <p className="mt-2 flex h-5 items-center justify-center gap-1 rounded-md bg-foreground text-[8px] font-medium text-background">Next <ArrowRight className="size-2.5" /></p>
    </>
  )
}

const Bar = ({ to, className }: { to: number; className?: string }) => <span className={cn("block h-[3px] overflow-hidden rounded-full bg-muted", className)}><span className="block h-full rounded-full bg-foreground" style={{ width: `${to}%` }} /></span>
const MACROS = [["Protein", "96", "150g", 64], ["Carbs", "138", "230g", 60], ["Fat", "31", "70g", 44]] as const

function Meal({ name, kcal, food }: { name: string; kcal: string; food: readonly (readonly [string, string])[] }) {
  return (
    <div className="mt-2.5">
      <p className="flex items-baseline gap-1 text-[8px] font-semibold">{name}<span className="text-[6.5px] font-normal text-muted-foreground">{kcal} kcal</span><span className="ml-auto flex items-center gap-0.5 self-center text-[7px] font-medium"><Plus className="size-2" />Add</span></p>
      {food.length ? <ul className="mt-1.5 divide-y divide-hairline rounded-lg border border-hairline px-1.5">{food.map(([f, k]) => <li key={f} className="flex justify-between py-[5px] text-[7.5px]"><span>{f}</span><span className="tabular-nums">{k}</span></li>)}</ul> : null}
    </div>
  )
}

function Diary() {
  return (
    <>
      <div className="mt-2.5 grid grid-cols-2 rounded-md bg-muted p-[2px] text-center text-[7px] font-medium"><span className="rounded-[4px] bg-background py-[4px] shadow-sm dark:bg-foreground/10">Diary</span><span className="py-[4px] text-muted-foreground">My plan</span></div>
      <p className="mt-2.5 flex items-center text-[12px] font-semibold tracking-tight">Today<ChevronLeft className="ml-auto size-2.5" /><ChevronRight className="ml-1 size-2.5 text-muted-foreground" /></p>
      <div className="mt-2 rounded-lg border border-hairline p-1.5">
        <p className="flex items-baseline gap-[3px] text-[6.5px] whitespace-nowrap text-muted-foreground tabular-nums"><b className="text-[13px] font-semibold tracking-tight text-foreground">1,240</b>of 2,150 kcal</p>
        <Bar to={58} className="mt-1.5 h-1" />
        <div className="mt-2 grid grid-cols-[1fr_1.2fr_.9fr] gap-1.5 text-[6px] text-muted-foreground tabular-nums">
          {MACROS.map(([n, got, of, to]) => <div key={n}><p>{n}</p><p className="mt-[3px] whitespace-nowrap"><span className="font-medium text-foreground">{got}</span>/{of}</p><Bar to={to} className="mt-[3px]" /></div>)}
        </div>
      </div>
      <Meal name="Breakfast" kcal="380" food={[["Porridge", "290"], ["Berries", "90"]]} />
      <Meal name="Lunch" kcal="560" food={[["Chicken", "340"], ["Rice", "220"]]} />
    </>
  )
}

/** A plan with only supplements in it. */
function Supplements() {
  return (
    <>
      <p className="mt-2 text-[10px] font-semibold">Supplements</p>
      {([["creatine", "Creatine", "5 g · Every day"], ["vitamin-d", "Vitamin D", "10 µg · Every day"], ["omega-3", "Omega-3", "1 g · With food"]] as const).map(([id, name, how]) => (
        <div key={id} className="mt-1.5 flex items-center gap-1.5 rounded-lg border border-hairline p-1.5"><SupplementIcon id={id} className="size-5" /><div><p className="text-[7.5px] font-medium">{name}</p><p className="mt-[3px] text-[6.5px] text-muted-foreground">{how}</p></div></div>
      ))}
    </>
  )
}

/** The diary, scrolled down a little. */
function Meals() {
  return (
    <>
      <Meal name="Lunch" kcal="560" food={[["Chicken", "340"], ["Rice", "220"]]} />
      <Meal name="Snacks" kcal="300" food={[["Greek yoghurt", "300"]]} />
      <p className="mt-3 text-[8px] font-semibold">Supplements</p>
      <div className="mt-1.5 flex items-center gap-1.5 rounded-lg border border-hairline p-1.5"><SupplementIcon id="vitamin-d" className="size-5" /><div><p className="text-[7.5px] font-medium">Vitamin D</p><p className="mt-[3px] text-[6.5px] text-muted-foreground">10 µg · Every day</p></div></div>
      <Meal name="Dinner" kcal="0" food={[]} />
    </>
  )
}

/** A round sports watch, part way through the same session. The strap is one piece behind it, so the face sits in its middle, and it runs off the bottom like the phones. */
export function Watch({ className }: { className?: string }) {
  return (
    <div className={cn("relative h-[156px] w-[88px]", className)}>
      <span className="absolute inset-y-0 left-1/2 w-11 -translate-x-1/2 rounded-xl bg-[#3a3835] dark:bg-[#35332f]" />
      <div className="absolute top-1/2 left-0 size-[88px] -translate-y-1/2 rounded-full bg-[#1d1c1a] p-[6px] shadow-[0_10px_30px_-8px_rgba(0,0,0,.35)] ring-1 ring-black/10 dark:bg-[#4a4742] dark:ring-white/10">
        <div className="relative grid size-full place-items-center rounded-full bg-background">
          <svg viewBox="0 0 76 76" className="absolute inset-0 size-full -rotate-90"><circle cx="38" cy="38" r="34" fill="none" strokeWidth="4" className="stroke-muted" /><circle cx="38" cy="38" r="34" fill="none" strokeWidth="4" strokeLinecap="round" stroke="oklch(0.74 0.12 45)" strokeDasharray="213.6" strokeDashoffset="85" /></svg>
          <div className="text-center leading-none"><p className="text-[8px] text-muted-foreground">3 of 6</p><p className="mt-1 text-[14px] font-semibold tabular-nums">400 m</p><p className="mt-1 text-[8px] font-medium">Hard</p></div>
        </div>
      </div>
    </div>
  )
}
