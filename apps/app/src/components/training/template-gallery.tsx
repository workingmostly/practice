"use client"

import { useActionState, useState } from "react"
import { BicepsFlexed, CalendarDays, Dumbbell, Flame, Footprints, House, Loader2, Sprout, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createProgram } from "@/app/(app)/training/actions"
import { PRACTICE_TEMPLATES, TEMPLATE_GOALS, type PracticeTemplate, type TemplateGoal } from "@/lib/practice-templates"
import { cn } from "@/lib/utils"

/** Each goal's look: an icon on a soft tint, so the gallery scans by goal at a glance. */
const GOAL_LOOK: Record<TemplateGoal, { icon: LucideIcon; tile: string }> = {
  start: { icon: Sprout, tile: "bg-emerald-50 text-emerald-700" },
  strength: { icon: Dumbbell, tile: "bg-stone-100 text-stone-700" },
  muscle: { icon: BicepsFlexed, tile: "bg-orange-50 text-orange-700" },
  home: { icon: House, tile: "bg-sky-50 text-sky-700" },
  conditioning: { icon: Flame, tile: "bg-rose-50 text-rose-700" },
  running: { icon: Footprints, tile: "bg-violet-50 text-violet-700" },
}

const perWeek = (n: number) => `${n} day${n === 1 ? "" : "s"} a week`

/** Practice's ready-made programs, filtered by goal. Opening one previews it, and "Use this" makes it the coach's own. */
export function TemplateGallery() {
  const [goal, setGoal] = useState<TemplateGoal | "all">("all")
  const [open, setOpen] = useState<PracticeTemplate | null>(null)
  const shown = PRACTICE_TEMPLATES.filter((t) => goal === "all" || t.goal === goal)

  return (
    <section>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">Practice templates</h2>
        <p className="text-sm text-muted-foreground">Ready to use. Each becomes your own copy to change.</p>
      </div>
      <div className="mt-3 mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter by goal">
        {(["all", ...Object.keys(TEMPLATE_GOALS)] as const).map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={goal === g}
            onClick={() => setGoal(g as TemplateGoal | "all")}
            className={cn(
              "h-8 rounded-full px-3 text-sm font-medium transition-colors",
              goal === g ? "bg-foreground text-background" : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {g === "all" ? "All" : TEMPLATE_GOALS[g as TemplateGoal]}
          </button>
        ))}
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
        {shown.map((t) => {
          const { icon: Icon, tile } = GOAL_LOOK[t.goal]
          return (
            <li key={t.key}>
              <button
                type="button"
                onClick={() => setOpen(t)}
                className="group flex h-full w-full flex-col rounded-xl border border-hairline p-4 text-left transition-shadow hover:shadow-card"
              >
                <div className="flex items-start gap-3">
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tile)}><Icon className="size-5" /></span>
                  <div className="min-w-0">
                    <p className="font-medium">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{[perWeek(t.perWeek), t.level, t.equipment].join(" · ")}</p>
                  </div>
                </div>
                <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{t.summary}</p>
                <div className="mt-auto flex flex-wrap gap-1 pt-3">
                  {t.days.map((d) => (
                    <span key={d.name} className="rounded-md bg-muted/70 px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">{d.name}</span>
                  ))}
                </div>
              </button>
            </li>
          )
        })}
      </ul>

      <Dialog open={open !== null} onOpenChange={(v) => { if (!v) setOpen(null) }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          {open ? <Preview template={open} /> : null}
        </DialogContent>
      </Dialog>
    </section>
  )
}

function Preview({ template: t }: { template: PracticeTemplate }) {
  const [state, action, pending] = useActionState(createProgram, null)
  const { icon: Icon, tile } = GOAL_LOOK[t.goal]
  return (
    <>
      <DialogHeader>
        <div className="flex items-center gap-3">
          <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", tile)}><Icon className="size-5" /></span>
          <div>
            <DialogTitle>{t.name}</DialogTitle>
            <p className="text-sm text-muted-foreground">
              {[perWeek(t.perWeek), t.level, t.equipment, t.weeks ? `${t.weeks} weeks` : null].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
        <DialogDescription className="pt-2">{t.summary}</DialogDescription>
      </DialogHeader>

      <div className="grid gap-3 sm:grid-cols-2">
        {t.days.map((d) => (
          <div key={d.name} className="rounded-xl border border-hairline">
            <p className="flex items-center gap-1.5 border-b border-hairline px-3 py-2 text-sm font-semibold">
              <CalendarDays className="size-3.5 text-muted-foreground" /> {d.name}
            </p>
            <ol className="divide-y divide-hairline">
              {d.exercises.map(([name, sets, reps, rest, notes], i) => (
                <li key={i} className="px-3 py-2">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0">{name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{sets > 1 ? `${sets} × ${reps}` : reps}</span>
                  </div>
                  {notes || rest ? (
                    <p className="text-xs text-muted-foreground">{[notes, rest ? `rest ${rest}` : null].filter(Boolean).join(" · ")}</p>
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>

      <form action={action} className="flex flex-wrap items-end gap-3 border-t border-hairline pt-4">
        <input type="hidden" name="starter" value={t.key} />
        {t.weeks ? <input type="hidden" name="weeks" value={t.weeks} /> : null}
        <div className="grid min-w-56 flex-1 gap-1.5">
          <Label htmlFor="tpl-name">Name your copy</Label>
          <Input id="tpl-name" name="name" required maxLength={120} defaultValue={t.name} />
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null} Use this template
        </Button>
        {state?.error ? <p className="w-full text-sm text-destructive">{state.error}</p> : null}
      </form>
    </>
  )
}
