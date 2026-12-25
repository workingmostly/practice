import Link from "next/link"
import { ArrowRight, Check, Timer } from "lucide-react"
import { ExerciseFigure } from "@/components/training/exercise-figure"
import { poseByName } from "@/lib/exercises/figure"
import { cn } from "@/lib/utils"

const BENCH = { name: "Bench Press", muscle: "chest", category: null, equipment: "barbell" } as const

/**
 * Practice's own workout player, on the Apps page: always on, so it's set apart from the apps a practice can
 * choose, with a small phone running off its bottom edge, showing a workout mid-way through.
 */
export function PlayerCard() {
  return (
    <li className="relative overflow-hidden rounded-xl border border-hairline bg-gradient-to-br from-[#FBF6EE] via-background to-[#F3F1FB] dark:from-muted/70 dark:to-muted/40 md:col-span-2">
      <div className="relative flex items-end gap-5 px-4 pt-4">
        <div className="min-w-0 flex-1 pb-4">
          <div className="flex items-center gap-3">
            <img src="/icons/practice-dark.svg" alt="" className="size-9 rounded-lg" />
            <div className="min-w-0">
              <p className="font-medium">Practice workout player</p>
              <p className="text-xs text-muted-foreground">Always on, for every client</p>
            </div>
          </div>
          <p className="mt-3 max-w-lg text-sm">
            Every client gets a link that plays their training plan in the gym, set by set with a rest timer. No app to
            download, and what they log comes straight back to you.
          </p>
          <Link href="/training" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
            Plan links are on each training plan <ArrowRight className="size-3.5" />
          </Link>
        </div>
        <PlayerPhone />
      </div>
    </li>
  )
}

/** The player, drawn small: Bench Press, two sets done, the third up next, resting. */
function PlayerPhone() {
  const pose = poseByName(BENCH.name) ?? undefined
  const sets = [
    { last: "60 × 6", kg: "60", reps: "6", done: true },
    { last: "60 × 6", kg: "60", reps: "6", done: true },
    { last: "60 × 5", kg: "62.5", reps: "5–6", done: false, next: true },
  ]
  return (
    <div aria-hidden className="relative hidden h-[150px] w-[142px] shrink-0 overflow-hidden sm:block">
      {/* Drawn at full size, shown at three quarters; the frame runs off the bottom of the card. */}
      <div className="absolute top-0 left-0 h-[270px] w-[190px] origin-top-left scale-75">
      <div className="absolute inset-x-0 top-0 -bottom-6 rounded-t-[32px] bg-gradient-to-b from-[#E6E3DE] to-[#C9C4BC] p-[1.5px] shadow-[0_14px_28px_-14px_rgba(0,0,0,.35)]">
        <div className="h-full rounded-t-[30.5px] bg-black p-[4px] pb-0">
          <div className="relative h-full overflow-hidden rounded-t-[26.5px] bg-[#FBFAF8] text-[#1a1918]">
            {/* Status bar and island */}
            <div className="flex h-[22px] items-center justify-between px-[14px] text-[7px] font-semibold">
              <span>9:41</span>
              <span className="absolute top-[5px] left-1/2 h-[11px] w-[44px] -translate-x-1/2 rounded-full bg-black" />
              <span className="flex items-center gap-[2px]">
                <span className="h-[4px] w-[8px] rounded-[1.5px] border-[.75px] border-current p-[.5px]"><span className="block h-full w-[70%] rounded-[.5px] bg-current" /></span>
              </span>
            </div>
            {/* Header */}
            <div className="flex items-center justify-between px-[10px] pt-[2px]">
              <span className="text-[9px] text-black/40">✕</span>
              <div className="text-center leading-tight">
                <p className="text-[8px] font-semibold">Upper A</p>
                <p className="text-[6px] text-black/45 tabular-nums">24:10</p>
              </div>
              <span className="text-[7px] font-medium">Finish</span>
            </div>
            {/* Progress */}
            <div className="mt-[6px] flex gap-[2px] px-[10px]">
              {[0.5, 0, 0, 0, 0, 0].map((p, i) => (
                <span key={i} className="h-[3px] flex-1 overflow-hidden rounded-full bg-black/8">
                  <span className="block h-full rounded-full bg-[#151413]" style={{ width: `${p * 100}%` }} />
                </span>
              ))}
            </div>
            {/* Exercise */}
            <div className="mt-[9px] flex items-center gap-[7px] px-[10px]">
              <ExerciseFigure exercise={BENCH} pose={pose} className="size-[30px] rounded-[8px]" />
              <div className="leading-tight">
                <p className="text-[5.5px] text-black/45">Exercise 1 of 6</p>
                <p className="text-[10px] font-semibold tracking-tight">Bench Press</p>
                <p className="text-[6px] text-black/50">4 × 5–6 · rest 2 min</p>
              </div>
            </div>
            {/* Sets */}
            <div className="mt-[8px] grid gap-[3px] px-[8px]">
              {sets.map((s, i) => (
                <div key={i} className={cn("grid grid-cols-[10px_1fr_28px_24px_17px] items-center gap-[3px] rounded-[6px] p-[2px]", s.done && "bg-emerald-50")}>
                  <span className="text-center text-[6px] font-semibold text-black/45">{i + 1}</span>
                  <span className="text-[5.5px] text-black/45">{s.last}</span>
                  <span className={cn("grid h-[14px] place-items-center rounded-[4px] text-[7px] font-medium tabular-nums", s.done ? "bg-transparent" : "bg-black/5", s.next && "ring-1 ring-[#151413]/30")}>{s.kg}</span>
                  <span className={cn("grid h-[14px] place-items-center rounded-[4px] text-[7px] tabular-nums", s.done ? "bg-transparent font-medium" : "bg-black/5 text-black/35")}>{s.reps}</span>
                  <span className={cn("grid size-[15px] place-items-center rounded-[4px]", s.done ? "bg-emerald-600 text-white" : "bg-black/6 text-black/35")}>
                    <Check className="size-[8px]" strokeWidth={3} />
                  </span>
                </div>
              ))}
            </div>
            {/* Rest timer */}
            <div className="absolute inset-x-0 bottom-[86px] flex items-center gap-[6px] border-t border-black/6 bg-white/95 px-[10px] py-[7px]">
              <span className="relative grid size-[22px] place-items-center">
                <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
                  <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(0,0,0,.08)" strokeWidth="4" />
                  <circle cx="18" cy="18" r="15" fill="none" stroke="#151413" strokeWidth="4" strokeLinecap="round" strokeDasharray="94.2" strokeDashoffset="28" />
                </svg>
                <Timer className="size-[8px] text-black/45" />
              </span>
              <div className="flex-1 leading-none">
                <p className="text-[5.5px] text-black/45">Rest</p>
                <p className="text-[11px] font-semibold tabular-nums">1:24</p>
              </div>
              <span className="rounded-[5px] bg-black/6 px-[6px] py-[3px] text-[6px] font-medium">Skip</span>
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  )
}
