"use client"

import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { Input } from "@/components/ui/input"
import { parseDose, UNITS, usualUnit, type SupplementItem, type Unit } from "@/lib/supplements"

/** How much of a supplement: a number, and the unit it's in. */
export function DoseInput({ item, onChange }: { item: SupplementItem; onChange: (dose: string) => void }) {
  const saved = parseDose(item.dose)
  // Kept here as typed, so "2." can become "2.5" and the unit can be picked before the number.
  const [amount, setAmount] = useState(saved?.amount ?? "")
  const [unit, setUnit] = useState<Unit>(saved?.unit ?? usualUnit(item.id))
  const update = (a: string, u: Unit) => {
    setAmount(a); setUnit(u)
    const n = a.replace(/\.$/, "")
    onChange(Number(n) > 0 ? `${n} ${u}` : "")
  }
  return (
    <div className="relative col-span-2 @md:col-span-1">
      <Input
        aria-label={`Dose of ${item.name}`} placeholder="Dose" inputMode="decimal" autoComplete="off" className="h-9 pr-18" value={amount}
        onChange={(e) => {
          const a = e.target.value.replace(",", ".").replace(/[^\d.]/g, "").replace(/^\./, "0.")
          if (/^\d{0,6}(\.\d{0,3})?$/.test(a)) update(a, unit)
        }}
      />
      <select
        aria-label={`Unit for ${item.name}`} value={unit} onChange={(e) => update(amount, e.target.value as Unit)}
        className="absolute inset-y-px right-px w-17 appearance-none rounded-r-[7px] border-l border-hairline bg-transparent pr-6 pl-2.5 text-sm text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
    </div>
  )
}
