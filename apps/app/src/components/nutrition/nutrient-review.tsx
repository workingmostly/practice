import { ArrowDown, ArrowUp, Check } from "lucide-react"
import { amount, averageOf, nutrient, standing, targetText, type Nutrient, type Standing, type Target } from "@/lib/nutrients"
import { suppliedBy } from "@/lib/supplement-nutrients"
import { ANSWERS, labelIn, type SupplementItem } from "@/lib/supplements"
import { byDay, type FoodEntry } from "@/lib/nutrition"

type Log = FoodEntry & { day: string }
type Row = { supplement?: number; food?: "enough"; label: string; unit: string; average: number; known: number; of: number; target?: string; standing?: Standing; top?: { name: string; share: number }[] }
type Macro = "calories" | "protein_g" | "carbs_g" | "fat_g"
/** Shown when a plan has the detailed diary and no targets of its own. */
const USUAL: Nutrient[] = ["fibre", "saturates", "salt"]

/** What a client gets on an average day they logged, against each target, and the foods it comes from. */
export function NutrientReview({ logs, today, plan, targets, supplements, answer }: { /** What they've been asked to take. */ supplements: SupplementItem[]; /** How they say they're getting on with them. */ answer: string | null; logs: Log[]; today: string; plan: Record<Macro, number | null>; targets: Target[] }) {
  // Today isn't over, so it would drag everything down.
  const days = byDay(logs).filter((d) => d.day < today).map((d) => d.foods)
  if (!days.length) return <p className="rounded-xl border border-dashed border-hairline px-4 py-5 text-sm text-muted-foreground">Averages show here once there’s a full day of food.</p>

  const all = days.flat()
  const supplied = suppliedBy(supplements)
  const macro = (k: Macro, label: string, unit: string): Row => {
    const known = all.filter((f) => f[k] != null)
    const average = known.reduce((sum, f) => sum + Number(f[k]), 0) / days.length
    const goal = plan[k]
    // Within a tenth is close enough for something nobody hits exactly.
    return { label, unit, average, known: known.length, of: all.length, ...(goal ? { target: amount(goal, unit), standing: average < goal * 0.9 ? "low" as const : average > goal * 1.1 ? "high" as const : "ok" as const } : {}) }
  }
  const rows: Row[] = [
    macro("calories", "Calories", " kcal"), macro("protein_g", "Protein", "g"), macro("carbs_g", "Carbs", "g"), macro("fat_g", "Fat", "g"),
    ...(targets.length ? targets : USUAL.map((n): Target => ({ n }))).map((t): Row => {
      const a = averageOf(days, t.n)
      const supplement = supplied[t.n]?.total ?? 0
      return {
        label: nutrient(t.n).label, unit: nutrient(t.n).unit, ...a, target: targetText(t) || undefined, standing: targetText(t) ? standing(a.average + supplement, t) : undefined,
        ...(supplement ? { supplement, ...(t.min != null && a.average >= t.min ? { food: "enough" as const } : {}) } : {}),
      }
    }),
  ]

  return (
    <div>
      <ul className="divide-y divide-hairline rounded-xl border border-hairline text-sm">
        {rows.map((r) => {
          // Too little is known to say they're low: the rest of it could be in the foods without figures.
          const unsure = r.known < r.of * 0.8 && r.standing === "low"
          // One or two missing hardly changes an average, so only say when it might.
          const partly = r.known > 0 && r.known < r.of * 0.9
          return (
            <li key={r.label} className="px-3.5 py-2.5">
              <div className="flex items-center gap-3">
                <span className="min-w-0 flex-1 font-medium">{r.label}</span>
                <span className="text-right tabular-nums"><span className="font-medium">{r.known || r.supplement ? amount(r.average + (r.supplement ?? 0), r.unit) : "Not known"}</span>{r.target ? <span className="text-muted-foreground"> · {r.target}</span> : null}</span>
                <span className="flex w-20 shrink-0 items-center justify-end gap-1 text-xs text-muted-foreground">{(r.known || r.supplement) && r.standing ? (unsure ? "Not sure" : <Mark is={r.standing} />) : null}</span>
              </div>
              {r.supplement ? <p className="mt-0.5 text-xs text-muted-foreground">{r.known ? amount(r.average, r.unit) : "An unknown amount"} from food, {amount(r.supplement, r.unit)} from supplements{r.food ? ". Food alone is enough" : ""}</p> : null}
              {r.top?.length || partly ? (
                <p className="mt-0.5 text-xs text-pretty text-muted-foreground">
                  {[r.top?.length ? `${r.supplement ? "Food is mostly" : "Mostly from"} ${r.top.map((f) => f.name).join("; ")}` : null, partly ? `Known for ${r.known} of ${r.of} foods` : null].filter(Boolean).join(" · ")}
                </p>
              ) : null}
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-xs text-pretty text-muted-foreground">Over the {days.length === 1 ? "one day" : `${days.length} days`} they logged in the last two weeks, not counting today. Foods nobody has the figures for aren’t counted.{rows.some((r) => r.supplement) ? ` Supplements are counted as if they take them all${answer === "some" || answer === "rarely" ? `, but they answered “${labelIn(ANSWERS, answer)}”` : ""}.` : ""}</p>
    </div>
  )
}

function Mark({ is }: { is: Standing }) {
  if (is === "ok") return <><Check className="size-3.5" /> On target</>
  return is === "low" ? <span className="flex items-center gap-1 font-medium text-foreground"><ArrowDown className="size-3.5" /> Low</span> : <span className="flex items-center gap-1 font-medium text-foreground"><ArrowUp className="size-3.5" /> High</span>
}
