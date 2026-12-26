"use client"

import { useActionState, useState } from "react"
import { Loader2 } from "lucide-react"
import { TemplateCard, TemplateHeader, Templates } from "@/components/plans/plan-cards"
import { DayIcon, SessionShape, StepList, sessionSummary } from "@/components/conditioning/session-bits"
import { Button } from "@/components/ui/button"
import { Chip } from "@/components/ui/chip"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createProgram } from "@/app/(app)/training/actions"
import { sportsText } from "@/lib/conditioning"
import type { Offers } from "@/lib/offers"
import { MIXES, PLAN_TEMPLATES, mixOf, type Mix } from "@/lib/plan-templates"
import type { PracticeTemplate } from "@/lib/practice-templates"
import type { DayBalance } from "@/lib/exercises/balance"
import { PlanShares } from "./plan-shares"

const perWeek = (n: number) => `${n} day${n === 1 ? "" : "s"} a week`
const sessionsIn = (t: PracticeTemplate) => t.days.flatMap((d) => d.session ?? [])
const metaOf = (t: PracticeTemplate) => [perWeek(t.perWeek), sportsText(sessionsIn(t)).toLowerCase()].filter(Boolean).join(" · ")

/** Practice's ready-made plans, for what the practice coaches. Opening one previews it, and "Use this" makes it the coach's own. */
export function TemplateGallery({ balances, offers }: { balances: Record<string, DayBalance[]>; offers: Offers }) {
  const [open, setOpen] = useState<PracticeTemplate | null>(null)
  const [mix, setMix] = useState<Mix | null>(null)
  const all = offers.includes("strength") && offers.includes("conditioning")
  const only = all ? mix : offers.includes("conditioning") ? "conditioning" : "strength"
  return (
    <Templates
      filter={all ? <><Chip active={!mix} onClick={() => setMix(null)}>All</Chip>{MIXES.map((m) => <Chip key={m.value} active={mix === m.value} onClick={() => setMix(m.value)}>{m.label}</Chip>)}</> : null}
    >
      {PLAN_TEMPLATES.filter((t) => !only || mixOf(t.days) === only).map((t) => <TemplateCard key={t.key} name={t.name} meta={metaOf(t)} summary={t.summary} onOpen={() => setOpen(t)}><PlanShares balance={balances[t.key] ?? []} sessions={sessionsIn(t)} /></TemplateCard>)}
      <Dialog open={open !== null} onOpenChange={(v) => { if (!v) setOpen(null) }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          {open ? <Preview template={open} balance={balances[open.key] ?? []} /> : null}
        </DialogContent>
      </Dialog>
    </Templates>
  )
}

function Preview({ template: t, balance }: { template: PracticeTemplate; balance: DayBalance[] }) {
  const [state, action, pending] = useActionState(createProgram, null)
  return (
    <>
      <TemplateHeader name={t.name} meta={[metaOf(t), t.level, t.equipment, t.weeks ? `${t.weeks} weeks` : null].filter(Boolean).join(" · ")} summary={t.summary}>
        <PlanShares balance={balance} sessions={sessionsIn(t)} />
      </TemplateHeader>

      <div className="grid gap-3 sm:grid-cols-2">
        {t.days.map((d) => (
          <div key={d.name} className="rounded-xl border border-hairline">
            <p className="flex items-center gap-1.5 border-b border-hairline px-3 py-2 text-sm font-semibold">
              <DayIcon session={d.session} className="size-3.5 text-muted-foreground" /> {d.name}{d.session ? <span className="ml-auto text-xs font-normal text-muted-foreground">{sessionSummary(d.session)}</span> : null}
            </p>
            {d.session ? (
              <div className="px-3 pt-3 pb-1"><SessionShape session={d.session} className="h-10" /><StepList session={d.session} className="mt-1" />{d.session.note ? <p className="pb-2 text-xs text-pretty text-muted-foreground">{d.session.note}</p> : null}</div>
            ) : (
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
            )}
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
