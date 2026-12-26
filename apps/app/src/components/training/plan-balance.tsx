import { REGIONS, type DayBalance, type Region } from "@/lib/exercises/balance"
import { cn } from "@/lib/utils"

export const FILL: Record<Region, string> = {
  push: "bg-[oklch(0.74_0.12_45)]",
  pull: "bg-[oklch(0.68_0.1_240)]",
  legs: "bg-[oklch(0.7_0.11_150)]",
  core: "bg-[oklch(0.7_0.09_300)]",
  cardio: "bg-[oklch(0.7_0.12_10)]",
  other: "bg-[oklch(0.75_0.02_80)]",
}

/**
 * What a training plan works, as one bar across all its days, drawn like a food plan's macros. Worked out from the
 * exercises, so a template and the plan made from it look the same.
 */
export function PlanBalance({ days, label }: { days: DayBalance[]; /** Shown above the bar. */ label?: string }) {
  const worked = days.filter((d) => d.parts.length)
  const parts = REGIONS.map((r) => ({ ...r, share: worked.reduce((n, d) => n + (d.parts.find((p) => p.region === r.key)?.share ?? 0), 0) / worked.length })).filter((r) => r.share > 0)
  return <ShareBar label={label} parts={parts.map((p) => ({ key: p.key, label: p.label, fill: FILL[p.key], share: p.share }))} />
}

/** One bar split into parts, with what each is underneath. */
export function ShareBar({ parts, label }: { parts: { key: string; label: string; fill: string; share: number }[]; label?: string }) {
  return (
    <div className="grid gap-2">
      <div>
        {label ? <p className="mb-1 text-[11px] leading-tight font-medium text-muted-foreground">{label}</p> : null}
        <div aria-hidden className="flex h-1.5 overflow-hidden rounded-full bg-muted">
          {parts.map((p) => <span key={p.key} className={p.fill} style={{ width: `${p.share * 100}%` }} />)}
        </div>
      </div>
      {parts.length ? (
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          {parts.map((p) => <span key={p.key} className="inline-flex items-center gap-1"><span className={cn("size-1.5 rounded-full", p.fill)} />{p.label}</span>)}
        </p>
      ) : null}
    </div>
  )
}
