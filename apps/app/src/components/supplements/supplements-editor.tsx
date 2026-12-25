"use client"

import { useState } from "react"
import { MessageSquarePlus, Pill, Plus, X } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import type { Stack } from "@/lib/data/supplements"
import { MOST, OFTEN, WHEN, type OwnSupplement, type SupplementItem } from "@/lib/supplements"
import { SupplementIcon } from "./supplement-icon"
import { SupplementPicker } from "./supplement-picker"

/** A list of supplements with the dose, how often and when for each. For a stack, or for one client. */
export function SupplementsEditor({ items, onChange, own, stacks = [], onStacks }: {
  items: SupplementItem[]; onChange: (items: SupplementItem[]) => void; own: OwnSupplement[]
  /** Offered in the picker too, when it's for a client. */
  stacks?: Stack[]; onStacks?: (stacks: Stack[]) => void
}) {
  const [picking, setPicking] = useState(false)
  const [noting, setNoting] = useState<string[]>([])
  const set = (id: string, change: Partial<SupplementItem>) => onChange(items.map((i) => (i.id === id ? { ...i, ...change } : i)))
  const add = <Button type="button" size="sm" variant="outline" disabled={items.length >= MOST} onClick={() => setPicking(true)}><Plus /> Add supplements</Button>

  return (
    <div>
      {items.length ? (
        <>
          <ul className="divide-y divide-hairline rounded-xl border border-hairline">
            {items.map((i) => (
              <li key={i.id} className="grid gap-2.5 p-3">
                <div className="flex items-center gap-2.5">
                  <SupplementIcon id={i.id} className="size-9" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{i.name}</span>
                  {i.note || noting.includes(i.id) ? null : (
                    <Button type="button" size="icon-sm" variant="ghost" aria-label={`Add a note to ${i.name}`} title="Add a note" className="text-muted-foreground" onClick={() => setNoting((n) => [...n, i.id])}><MessageSquarePlus /></Button>
                  )}
                  <Button type="button" size="icon-sm" variant="ghost" aria-label={`Take ${i.name} off`} title="Take off" className="text-muted-foreground" onClick={() => onChange(items.filter((x) => x.id !== i.id))}><X /></Button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <Input aria-label={`Dose of ${i.name}`} placeholder="Dose, e.g. 1 capsule" className="col-span-2 h-9 sm:col-span-1" maxLength={60} autoComplete="off" value={i.dose} onChange={(e) => set(i.id, { dose: e.target.value })} />
                  <NativeSelect aria-label={`How often to take ${i.name}`} value={i.often} onChange={(e) => set(i.id, { often: e.target.value as SupplementItem["often"] })}>
                    {OFTEN.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </NativeSelect>
                  <NativeSelect aria-label={`When to take ${i.name}`} value={i.when} onChange={(e) => set(i.id, { when: e.target.value as SupplementItem["when"] })}>
                    {WHEN.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </NativeSelect>
                </div>
                {i.note || noting.includes(i.id) ? (
                  <Input aria-label={`Note about ${i.name}`} placeholder="Brand, form or how to take it" autoFocus={!i.note} maxLength={200} value={i.note} onChange={(e) => { if (!noting.includes(i.id)) setNoting((n) => [...n, i.id]); set(i.id, { note: e.target.value }) }} />
                ) : null}
              </li>
            ))}
          </ul>
          <div className="mt-2.5">{add}</div>
        </>
      ) : (
        <EmptyState icon={Pill} title="No supplements yet" size="compact" className="max-w-none rounded-xl border border-dashed border-hairline py-6" actions={add} />
      )}
      {picking ? <SupplementPicker has={items} own={own} stacks={stacks} onClose={() => setPicking(false)} onAdd={(next, used) => { onChange(next); onStacks?.(used) }} /> : null}
    </div>
  )
}
