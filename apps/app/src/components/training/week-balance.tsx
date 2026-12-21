import { REGIONS, type DayBalance, type Region } from "@/lib/exercises/balance"
import { cn } from "@/lib/utils"

const FILL: Record<Region, string> = {
  push: "bg-[oklch(0.74_0.12_45)]",
  pull: "bg-[oklch(0.68_0.1_240)]",
  legs: "bg-[oklch(0.7_0.11_150)]",
  core: "bg-[oklch(0.7_0.09_300)]",
  cardio: "bg-[oklch(0.7_0.12_10)]",
  other: "bg-[oklch(0.75_0.02_80)]",
}

const pct = (n: number) => `${Math.round(n * 100)}%`

/**
 * A program's week at a glance: a bar for each day, split by what it trains (push, pull, legs, core, cardio).
 * Worked out from the exercises, so a template and the program made from it look the same.
 */
export function WeekBalance({ days, className, legend = true }: { days: DayBalance[]; className?: string; legend?: boolean }) {
  if (!days.length) return null
  const used = REGIONS.filter((r) => days.some((d) => d.parts.some((p) => p.region === r.key)))
  return (
    <div className={cn("grid gap-2", className)}>
      <ol className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(days.length, 7)}, minmax(0, 1fr))` }}>
        {days.slice(0, 7).map((d, i) => {
          const title = d.parts.length ? `${d.name}: ${d.parts.map((p) => `${REGIONS.find((r) => r.key === p.region)!.label.toLowerCase()} ${pct(p.share)}`).join(", ")}` : `${d.name}: no exercises yet`
          return (
            <li key={i} title={title} className="min-w-0">
              <span className="sr-only">{title}</span>
              <span aria-hidden className="block truncate text-[11px] leading-tight font-medium text-muted-foreground">{d.name}</span>
              <span aria-hidden className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-muted">
                {d.parts.map((p) => <span key={p.region} className={FILL[p.region]} style={{ width: pct(p.share) }} />)}
              </span>
            </li>
          )
        })}
      </ol>
      {legend && used.length ? (
        <p aria-hidden className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          {used.map((r) => (
            <span key={r.key} className="inline-flex items-center gap-1"><span className={cn("size-1.5 rounded-full", FILL[r.key])} />{r.label}</span>
          ))}
        </p>
      ) : null}
    </div>
  )
}
