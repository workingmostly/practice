import { FILL } from "@/components/training/plan-balance"
import { cn } from "@/lib/utils"

const PARTS = [{ key: "protein", label: "Protein", kcal: 4, fill: FILL.push }, { key: "carbs", label: "Carbs", kcal: 4, fill: FILL.pull }, { key: "fat", label: "Fat", kcal: 9, fill: FILL.legs }] as const

/** Where a day's calories come from, drawn like what a training plan works. Give it grams, or a template's percentages. */
export function MacroSplit({ calories, unit, protein, carbs, fat }: { calories?: number | null; unit: "g" | "%"; protein: number | null; carbs: number | null; fat: number | null }) {
  const has = { protein, carbs, fat }
  const parts = PARTS.flatMap((p) => (has[p.key] ? [{ ...p, n: has[p.key]!, share: has[p.key]! * (unit === "g" ? p.kcal : 1) }] : []))
  // Against the calorie target where there is one, so macros left out show as a gap.
  const all = Math.max(parts.reduce((n, p) => n + p.share, 0), calories ?? 0)
  if (!parts.length && !calories) return <p className="text-sm text-muted-foreground">No targets yet</p>
  return (
    <div className="grid gap-2">
      <div>
        {calories ? <p className="mb-1 text-[11px] leading-tight font-medium text-muted-foreground">{calories.toLocaleString("en-GB")} kcal</p> : null}
        <div aria-hidden className="flex h-1.5 overflow-hidden rounded-full bg-muted">
          {parts.map((p) => <span key={p.key} className={p.fill} style={{ width: `${(p.share / all) * 100}%` }} />)}
        </div>
      </div>
      {parts.length ? (
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          {parts.map((p) => <span key={p.key} className="inline-flex items-center gap-1"><span className={cn("size-1.5 rounded-full", p.fill)} />{p.label} {p.n}{unit}</span>)}
        </p>
      ) : null}
    </div>
  )
}
