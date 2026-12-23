import { Clock, Link2 } from "lucide-react"
import { restLabel, summariseSets, supersetLetters } from "@/lib/exercises/plan"
import type { Exercise, PlanDay } from "@/lib/exercises/types"
import { cn } from "@/lib/utils"
import { ExerciseTile } from "./exercise-bits"

/**
 * The day as the client will see it on their phone from the plan link: what to do, in order,
 * with buttons to take it into their own app.
 */
export function ClientPreview({ day, dayIndex, byId, minutes }: { day: PlanDay; dayIndex: number; byId: Map<string, Exercise>; minutes: number }) {
  const letters = supersetLetters(day)
  const strongMissing = day.exercises.filter((pe) => !byId.get(pe.exerciseId)?.apps.strong).length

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
            <div className="mt-3 grid grid-cols-2 gap-2">
              <AppButton icon="/icons/strong.png" label="Open in Strong" />
              <AppButton icon="/icons/hevy.png" label="Save to Hevy" />
            </div>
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
          {day.exercises.length && strongMissing ? (
            <p className="px-4 py-3 text-[11px] text-muted-foreground">
              {strongMissing} exercise{strongMissing === 1 ? " isn't" : "s aren't"} in Strong&apos;s built-in list yet, so the client adds {strongMissing === 1 ? "it" : "them"} as custom exercises.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  )
}

function AppButton({ icon, label }: { icon: string; label: string }) {
  return (
    <span className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-hairline text-xs font-medium">
      <img src={icon} alt="" className="size-4 rounded" />
      {label}
    </span>
  )
}
