"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { nutrient, type Nutrient } from "@/lib/nutrients"
import { caloriesFrom, type Food } from "@/lib/nutrition"

const MACROS = [["calories", "Calories"], ["protein_g", "Protein (g)"], ["carbs_g", "Carbs (g)"], ["fat_g", "Fat (g)"]] as const

/** Food typed in with its numbers. `extra` are the other things on a label that the client's coach wants to see. */
export function TypedFood({ start = "", hidden = false, extra = [], pending, onAdd, children }: {
  start?: string; hidden?: boolean; extra?: Nutrient[]; pending: boolean; onAdd: (f: Food) => void
  /** Goes under the name, given what's been typed so far. */
  children?: (q: string) => React.ReactNode
}) {
  const [f, setF] = useState<Record<string, string>>({ name: start })
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF((x) => ({ ...x, [k]: k === "name" ? e.target.value : e.target.value.replace(",", ".").replace(k === "calories" ? /\D/g : /[^\d.]/g, "").slice(0, 6) }))
  const n = (s?: string) => (s?.trim() && Number.isFinite(Number(s)) ? Number(s) : null)
  const macros = { protein_g: n(f.protein_g), carbs_g: n(f.carbs_g), fat_g: n(f.fat_g) }
  const worked = caloriesFrom(macros)
  const calories = n(f.calories) ?? (worked || null)
  const name = f.name.trim()
  const ok = Boolean(name) && (hidden || calories !== null)
  const box = (k: string, label: string, placeholder = "–") => (
    <div key={k} className="grid gap-1.5">
      <Label htmlFor={k} className="text-xs whitespace-nowrap">{label}</Label>
      <Input id={k} inputMode={k === "calories" ? "numeric" : "decimal"} autoComplete="off" value={f[k] ?? ""} onChange={set(k)} placeholder={placeholder} />
    </div>
  )

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (!ok) return
        const known = Object.fromEntries(extra.flatMap((k) => { const v = n(f[k]); return v === null ? [] : [[k, v]] }))
        onAdd({ name, ...(hidden ? { calories: null, protein_g: null, carbs_g: null, fat_g: null } : { calories, ...macros }), ...(Object.keys(known).length ? { nutrients: known } : {}) })
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="food">What did you eat?</Label>
        <Input id="food" autoFocus autoComplete="off" maxLength={120} value={f.name} onChange={set("name")} placeholder={hidden ? "A bowl of chicken and rice" : "Chicken and rice"} />
      </div>
      {children?.(name.toLowerCase())}
      {hidden ? null : <div className="grid grid-cols-4 gap-2">{MACROS.map(([k, label]) => box(k, label, k === "calories" && worked ? String(worked) : "–"))}</div>}
      {hidden || !extra.length ? null : (
        <div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{extra.map((k) => box(k, `${nutrient(k).label} (g)`))}</div>
          <p className="mt-2 text-xs text-muted-foreground">Leave anything blank that you don’t know.</p>
        </div>
      )}
      <Button type="submit" size="lg" disabled={pending || !ok}>{pending ? <Loader2 className="animate-spin" /> : null} Add</Button>
    </form>
  )
}
