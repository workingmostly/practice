"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
import { RemoveButton } from "@/components/nutrition/plan-targets"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { NUTRIENT_KEYS, nutrient, type Nutrient } from "@/lib/nutrients"
import type { SupplementItem } from "@/lib/supplements"

type Row = { n: Nutrient; v: string }
/** Food labels cover these, so they come last here. */
const ORDER = [...NUTRIENT_KEYS].sort((a, b) => Number(nutrient(a).kind === "food") - Number(nutrient(b).kind === "food"))

/** What's in one dose, copied from the label, so it can count towards a plan's targets. */
export function LabelAmounts({ item, onChange }: { item: SupplementItem; onChange: (contains: SupplementItem["contains"]) => void }) {
  // Kept as typed. Only the ones with an amount are saved.
  const [rows, setRows] = useState<Row[]>(() => item.contains?.map((c) => ({ n: c.n, v: String(c.v) })) ?? [])
  const change = (next: Row[]) => {
    setRows(next)
    const filled = next.flatMap((r) => (Number(r.v) > 0 ? [{ n: r.n, v: Number(r.v) }] : []))
    onChange(filled.length ? filled : undefined)
  }
  const free = ORDER.filter((n) => !rows.some((r) => r.n === n))
  const add = () => change([...rows, { n: free[0], v: "" }])
  if (!rows.length) return <Button type="button" size="sm" variant="ghost" className="-ml-2 justify-self-start text-muted-foreground" onClick={add}><Plus /> Add what’s on the label</Button>
  return (
    <div className="grid gap-2 rounded-lg bg-muted/50 p-3">
      <p className="text-xs text-muted-foreground">In one dose, from the label. This counts towards your targets.</p>
      {rows.map((r, i) => (
        <div key={r.n} className="flex items-center gap-2">
          <NativeSelect aria-label={`Nutrient ${i + 1} in ${item.name}`} value={r.n} onChange={(e) => change(rows.map((x, j) => (j === i ? { ...x, n: e.target.value as Nutrient } : x)))} className="min-w-0 flex-1 bg-background">
            {ORDER.filter((n) => n === r.n || free.includes(n)).map((n) => <option key={n} value={n}>{nutrient(n).label}</option>)}
          </NativeSelect>
          <span className="relative w-24 shrink-0">
            <Input inputMode="decimal" aria-label={`${nutrient(r.n).label} in ${item.name}`} placeholder="–" autoFocus={!r.v} value={r.v} className="h-9 bg-background pr-9 tabular-nums" onChange={(e) => { const v = e.target.value.replace(",", "."); if (/^\d{0,5}(\.\d{0,2})?$/.test(v)) change(rows.map((x, j) => (j === i ? { ...x, v } : x))) }} />
            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">{nutrient(r.n).unit}</span>
          </span>
          <RemoveButton label={`Remove ${nutrient(r.n).label.toLowerCase()}`} onClick={() => change(rows.filter((_, j) => j !== i))} />
        </div>
      ))}
      {free.length ? <Button type="button" size="sm" variant="ghost" className="-ml-2 justify-self-start text-muted-foreground" onClick={add}><Plus /> Add another</Button> : null}
    </div>
  )
}
