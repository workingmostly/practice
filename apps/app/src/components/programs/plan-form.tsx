"use client"

import { useActionState, useEffect, useState, useTransition } from "react"
import { Copy, Loader2, MoreHorizontal, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { fromDraft, PlanExtras, toDraft, type ExtrasDraft } from "@/components/nutrition/plan-extras"
import { deletePlan, duplicatePlan, type FormState } from "@/app/(app)/nutrition/actions"
import { gramsFor, type NutritionTemplate } from "@/lib/nutrition-templates"
import type { Reading } from "@/lib/data/content"
import { toExtras } from "@/lib/plan-extras"
import type { Tables } from "@/lib/supabase/types"

/** Create or edit a nutrition plan. Shows how the macros add up against the calorie target. */
export function PlanForm({
  action, plan, template, library, submitLabel,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>
  plan?: Tables<"nutrition_plans">
  /** One of ours that a new plan starts from. */
  template?: NutritionTemplate
  /** What a plan can point clients to read. */
  library: Reading
  submitLabel: string
}) {
  const [state, formAction, pending] = useActionState(action, null)
  const [m, setM] = useState({
    calories: plan?.calories?.toString() ?? "",
    protein_g: plan?.protein_g?.toString() ?? "",
    carbs_g: plan?.carbs_g?.toString() ?? "",
    fat_g: plan?.fat_g?.toString() ?? "",
  })
  // From a template, the grams follow the calories until the coach sets one themselves.
  const [split, setSplit] = useState(template?.split)
  const [extras, setExtras] = useState<ExtrasDraft>(() => toDraft(plan ? toExtras(plan.extras) : template?.extras ?? {}))
  const [touched, setTouched] = useState(Boolean(template?.extras))
  const [busy, start] = useTransition()
  const n = (s: string) => Number.parseInt(s, 10) || 0
  const fromMacros = n(m.protein_g) * 4 + n(m.carbs_g) * 4 + n(m.fat_g) * 9
  const gap = m.calories ? fromMacros - n(m.calories) : 0

  useEffect(() => {
    if (state?.error) toast.error(state.error)
    else if (state?.ok) toast.success("Plan saved")
  }, [state])

  const set = (k: keyof typeof m) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value.replace(/\D/g, "").slice(0, 5)
    if (k !== "calories") setSplit(undefined)
    const g = k === "calories" && split ? gramsFor(n(v), split) : null
    setM((x) => ({ ...x, [k]: v, ...(g ? { protein_g: String(g.protein_g || ""), carbs_g: String(g.carbs_g || ""), fat_g: String(g.fat_g || "") } : {}) }))
  }

  return (
    <form action={formAction} className="grid gap-5">
      <div className="flex items-end gap-2">
        <div className="grid flex-1 gap-1.5">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" required maxLength={120} defaultValue={plan?.name ?? template?.name ?? ""} placeholder="Cut: 2,000 kcal" autoFocus={!plan} />
        </div>
        {plan ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" size="icon" variant="outline" aria-label="More" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => start(() => duplicatePlan(plan.id))}><Copy /> Duplicate</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => { if (confirm("Delete this plan? Clients on it will no longer have a plan.")) start(() => deletePlan(plan.id)) }}>
                <Trash2 /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Macro id="calories" label="Calories" unit="kcal" value={m.calories} onChange={set("calories")} />
        <Macro id="protein_g" label="Protein" unit="g" value={m.protein_g} onChange={set("protein_g")} />
        <Macro id="carbs_g" label="Carbs" unit="g" value={m.carbs_g} onChange={set("carbs_g")} />
        <Macro id="fat_g" label="Fat" unit="g" value={m.fat_g} onChange={set("fat_g")} />
      </div>
      {split && !fromMacros ? <p className="-mt-2 text-sm text-muted-foreground">Enter the calories and the rest fills in: {split.protein}% protein, {split.carbs}% carbs and {split.fat}% fat.</p> : null}
      {fromMacros ? (
        <p className="-mt-2 text-sm text-muted-foreground">
          The macros add up to {fromMacros.toLocaleString("en-GB")} kcal
          {m.calories ? (Math.abs(gap) <= 50 ? ", which matches the target." : `, ${Math.abs(gap)} kcal ${gap > 0 ? "over" : "under"} the target.`) : "."}
          {!m.calories ? (
            <button type="button" className="ml-1 underline" onClick={() => setM((x) => ({ ...x, calories: String(fromMacros) }))}>Use as target</button>
          ) : null}
        </p>
      ) : null}

      <PlanExtras value={extras} onChange={(v) => { setExtras(v); setTouched(true) }} library={library} />
      {touched ? <input type="hidden" name="extras" value={JSON.stringify(fromDraft(extras))} /> : null}

      <div className="grid gap-1.5">
        <Label htmlFor="link_url">Link to a full plan (optional)</Label>
        <Input id="link_url" name="link_url" type="url" defaultValue={plan?.link_url ?? ""} placeholder="https://notion.so/…" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="notes">Notes for your clients</Label>
        <Textarea id="notes" name="notes" defaultValue={plan?.notes ?? ""} placeholder="Meal timing, foods to favour, refeed days…" className="min-h-28" />
        <p className="text-xs text-muted-foreground">Clients see these, and the link above, with their targets.</p>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox name="is_template" defaultChecked={plan?.is_template ?? false} /> Save as a template to reuse
      </label>
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? <Loader2 className="animate-spin" /> : null} {submitLabel}
      </Button>
    </form>
  )
}

function Macro({ id, label, unit, value, onChange }: { id: string; label: string; unit: string; value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input id={id} name={id} inputMode="numeric" value={value} onChange={onChange} className="pr-11" placeholder="–" />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">{unit}</span>
      </div>
    </div>
  )
}
