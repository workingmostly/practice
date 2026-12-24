import { Clock, Link2, Play } from "lucide-react"
import { restLabel, summariseSets, supersetLetters } from "@/lib/exercises/plan"
import type { Exercise, PlanDay } from "@/lib/exercises/types"
import { currentStrongLink } from "@/lib/strong"
import { cn } from "@/lib/utils"
import { ExerciseTile } from "./exercise-bits"

/**
 * The day as the client will see it on their phone from the plan link: what to do, in order,
 * and the way into Strong if the day has a link.
 */
export function ClientPreview({ day, dayIndex, byId, minutes, strong }: { day: PlanDay; dayIndex: number; byId: Map<string, Exercise>; minutes: number; strong: boolean }) {
  const letters = supersetLetters(day)

  return (
    <div>
      <p className="mb-2 text-xs font-medium text-muted-foreground">What your client sees</p>
      <div className="rounded-[2rem] border border-hairline bg-sidebar p-2 shadow-card">
        <div className="max-h-[calc(100dvh-11rem)] overflow-y-auto rounded-[1.5rem] bg-background [scrollbar-width:none]">
          <div className="px-4 pt-5 pb-4">
            <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Day {dayIndex + 1}</p>
            <h4 className="mt-0.5 text-lg font-semibold tracking-tight">{day.name || `Day ${dayIndex + 1}`}</h4>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="size-3" /> About {minutes} min · {day.exercises.length} exercise{day.exercises.length === 1 ? "" : "s"}
            </p>
            {day.exercises.length ? (
              <div className="mt-3 flex gap-2 text-xs font-medium">
                <span className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-foreground text-background"><Play className="size-3.5" /> Start</span>
                {strong && currentStrongLink(day) ? (
                  <span className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-hairline"><img src="/icons/strong.png" alt="" className="size-4 rounded" /> Add to Strong</span>
                ) : null}
              </div>
            ) : null}
          </div>

          <ol className="border-t border-hairline">
            {day.exercises.map((pe, i) => {
              const ex = byId.get(pe.exerciseId)
              if (!ex) return null
              const startsSuperset = pe.superset && day.exercises[i - 1]?.superset !== pe.superset
              const inSuperset = Boolean(pe.superset)
              const endsSuperset = pe.superset && day.exercises[i + 1]?.superset !== pe.superset
              return (
                <li key={pe.key} className={cn("px-4", inSuperset && "bg-muted/40")}>
                  {startsSuperset ? (
                    <p className="flex items-center gap-1 pt-3 text-[11px] font-semibold text-muted-foreground">
                      <Link2 className="size-3" /> Superset {letters.get(pe.superset!)}
                    </p>
                  ) : null}
                  <div className={cn("flex gap-3 py-3", !(inSuperset && !endsSuperset) && "border-b border-hairline")}>
                    <ExerciseTile exercise={ex} className="size-10 rounded-lg text-[10px]" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{ex.name}</p>
                      <p className="text-xs text-muted-foreground">{summariseSets(pe.sets, ex.measure)}</p>
                      {pe.notes ? <p className="mt-1 text-xs text-foreground/80">{pe.notes}</p> : null}
                      {(!inSuperset || endsSuperset) && pe.restSeconds ? (
                        <p className="mt-1 text-[11px] text-muted-foreground">Rest {restLabel(pe.restSeconds)}</p>
                      ) : null}
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
          {!day.exercises.length ? <p className="px-4 py-10 text-center text-xs text-muted-foreground">Add exercises to see the day here.</p> : null}
        </div>
      </div>
    </div>
  )
}
