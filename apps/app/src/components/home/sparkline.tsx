import type { Trend } from "@/lib/trends"
import { cn } from "@/lib/utils"

const W = 80
const H = 28
const PAD = 2

const TONE = {
  up: "text-emerald-600 dark:text-emerald-400",
  down: "text-rose-600 dark:text-rose-400",
  flat: "text-muted-foreground",
} as const

/**
 * A small trend line that shrinks to the room it has. Coloured by which way the latest point moved. When `partial` is set the
 * last stretch is dashed, for a period that hasn't finished yet (this month's takings).
 */
export function Sparkline({ trend, label, partial, className }: { trend: Trend; label: string; partial?: boolean; className?: string }) {
  const { points, direction } = trend
  if (points.length < 2 || points.every((v) => v === 0)) return null

  const max = Math.max(...points)
  const min = Math.min(...points)
  const span = max - min || 1
  const xy = points.map((v, i) => [
    PAD + (i / (points.length - 1)) * (W - PAD * 2),
    // A flat line sits in the middle rather than on the floor.
    max === min ? H / 2 : H - PAD - ((v - min) / span) * (H - PAD * 2),
  ])
  const path = (pts: number[][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ")
  const solid = partial ? xy.slice(0, -1) : xy
  const area = `${path(solid)} L${solid[solid.length - 1][0].toFixed(1)},${H} L${PAD},${H} Z`

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className={cn("h-7 w-full min-w-10 max-w-20 overflow-visible", TONE[direction], className)}
      role="img"
      aria-label={label}
    >
      <path d={area} fill="currentColor" opacity={0.08} />
      <path d={path(solid)} fill="none" stroke="currentColor" strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
      {partial ? <path d={path(xy.slice(-2))} fill="none" stroke="currentColor" strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeDasharray="2 2.5" strokeLinecap="round" /> : null}
    </svg>
  )
}
