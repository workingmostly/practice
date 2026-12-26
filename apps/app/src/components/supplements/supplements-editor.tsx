"use client"

import { useState } from "react"
import { MessageSquarePlus, Pill, Plus, X } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { SupplementTemplate } from "@/lib/data/supplements"
import { needsLabel, supplementNotes } from "@/lib/supplement-nutrients"
import { MOST, OFTEN, WHEN, type OwnSupplement, type SupplementItem } from "@/lib/supplements"
import { DoseInput } from "./dose-input"
import { LabelAmounts } from "./label-amounts"
import { SupplementIcon } from "./supplement-icon"
import { SupplementInfoDialog } from "./supplement-info"
import { SupplementPicker } from "./supplement-picker"

/** A list of supplements with the dose, how often and when for each. For a plan or one client. */
export function SupplementsEditor({ items, onChange, own, uses, templates = [], onTemplates, bare = false }: {
  items: SupplementItem[]; onChange: (items: SupplementItem[]) => void; own: OwnSupplement[]; uses: Record<string, number>
  /** The coach's templates, offered in the picker too. */
  templates?: SupplementTemplate[]; onTemplates?: (used: SupplementTemplate[]) => void
  /** Somewhere that already says what it's for, so it needs no more than the button when it's empty. */
  bare?: boolean
}) {
  const [picking, setPicking] = useState(false)
  const [about, setAbout] = useState<SupplementItem | null>(null)
  const [noting, setNoting] = useState<string[]>([])
  const set = (id: string, change: Partial<SupplementItem>) => onChange(items.map((i) => (i.id === id ? { ...i, ...change } : i)))
  const notes = supplementNotes(items)
  const add = <Button type="button" size="sm" variant="outline" disabled={items.length >= MOST} onClick={() => setPicking(true)}><Plus /> Add supplements</Button>

  return (
    <div className="@container">
      {items.length ? (
        <>
          <ul className="divide-y divide-hairline rounded-xl border border-hairline">
            {items.map((i) => (
              <li key={i.id} className="grid gap-2.5 p-3">
                <div className="flex items-center gap-2.5">
                  <SupplementIcon id={i.id} className="size-9" />
                  <span className="min-w-0 flex-1 truncate"><button type="button" className="max-w-full truncate text-sm font-medium hover:underline" onClick={() => setAbout(i)}>{i.name}</button></span>
                  {i.note || noting.includes(i.id) ? null : (
                    <IconButton tip="Add a note" label={`Add a note to ${i.name}`} onClick={() => setNoting((n) => [...n, i.id])}><MessageSquarePlus /></IconButton>
                  )}
                  <IconButton tip="Remove" label={`Remove ${i.name}`} onClick={() => onChange(items.filter((x) => x.id !== i.id))}><X /></IconButton>
                </div>
                <div className="grid grid-cols-2 gap-2 @md:grid-cols-3">
                  <DoseInput item={i} onChange={(dose) => set(i.id, { dose })} />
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
                {needsLabel(i.id) ? <LabelAmounts item={i} onChange={(contains) => set(i.id, { contains })} /> : null}
              </li>
            ))}
          </ul>
          {notes.length ? <ul className="mt-2.5 grid gap-1.5 rounded-lg bg-muted/60 px-3 py-2.5 text-sm text-pretty">{notes.map((n) => <li key={n}>{n}</li>)}</ul> : null}
          <div className="mt-2.5">{add}</div>
        </>
      ) : bare ? add : (
        <EmptyState icon={Pill} title="No supplements yet" size="compact" className="max-w-none rounded-xl border border-dashed border-hairline py-6" actions={add} />
      )}
      {about ? <SupplementInfoDialog id={about.id} name={about.name} link={about.link} onClose={() => setAbout(null)} /> : null}
      {picking ? <SupplementPicker has={items} own={own} uses={uses} templates={templates} onClose={() => setPicking(false)} onAdd={(next, used) => { onChange(next); onTemplates?.(used) }} /> : null}
    </div>
  )
}

function IconButton({ tip, label, onClick, children }: { tip: string; /** Says which supplement too, for screen readers. */ label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild><Button type="button" size="icon-sm" variant="ghost" aria-label={label} className="text-muted-foreground" onClick={onClick}>{children}</Button></TooltipTrigger>
      <TooltipContent>{tip}</TooltipContent>
    </Tooltip>
  )
}
