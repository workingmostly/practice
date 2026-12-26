"use client"

import { ChevronDown } from "lucide-react"
import { formatWhen } from "@/lib/format"
import { SPORTS, doneText, type DoneSession } from "@/lib/conditioning"
import type { PastWorkout } from "@/lib/workout-history"

/** The workouts a client has done lately. Open one to see every set. */
export function WorkoutHistory({ workouts, timezone }: { workouts: PastWorkout[]; timezone: string }) {
  return (
    <ul className="divide-y divide-hairline rounded-xl border border-hairline text-sm">
      {workouts.map((w) => (
        <li key={w.id}>
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-3.5 py-2.5 hover:bg-muted/50 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{w.day}</span>
                <span className="block truncate text-xs text-muted-foreground">{formatWhen(w.finishedAt, timezone)}{w.byClient ? "" : " · with you"}</span>
              </span>
              <span className="shrink-0 text-right text-muted-foreground tabular-nums">
                {w.session ? doneText(w.session) : [`${w.sets} set${w.sets === 1 ? "" : "s"}`, w.volume ? `${w.volume.toLocaleString("en-GB")} kg` : null, w.minutes ? `${w.minutes} min` : null].filter(Boolean).join(" · ")}
              </span>
              <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            {w.session ? <SessionDone session={w.session} /> : <ul className="grid gap-1.5 border-t border-hairline bg-muted/30 px-3.5 py-3">
              {w.exercises.map((e, i) => (
                <li key={i} className="flex justify-between gap-4">
                  <span className="min-w-0 truncate">{e.name}</span>
                  <span className="text-right text-muted-foreground tabular-nums">{e.did ?? "Skipped"}</span>
                </li>
              ))}
            </ul>}
          </details>
        </li>
      ))}
    </ul>
  )
}

/** How a run, ride or swim went, in their words. */
function SessionDone({ session: s }: { session: DoneSession }) {
  return (
    <div className="grid gap-1.5 border-t border-hairline bg-muted/30 px-3.5 py-3">
      <p className="flex justify-between gap-4"><span>{SPORTS[s.sport]}</span><span className="text-muted-foreground tabular-nums">{s.effort ? `Effort ${s.effort} out of 10` : "No effort given"}</span></p>
      {s.note ? <p className="text-pretty whitespace-pre-line text-muted-foreground">“{s.note}”</p> : null}
    </div>
  )
}
