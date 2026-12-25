"use client"

import { useState, useTransition } from "react"
import { Loader2, Plus } from "lucide-react"
import { toast } from "sonner"
import { saveOwn } from "@/app/(app)/nutrition/supplements/actions"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import type { Stack } from "@/lib/data/supplements"
import { addStack, GROUPS, matches, newItem, type OwnSupplement, type SupplementItem } from "@/lib/supplements"
import { SupplementIcon } from "./supplement-icon"

/** Tick supplements from the library, whole stacks, or type one that isn't there. */
export function SupplementPicker({ has, own, stacks, onAdd, onClose }: {
  has: SupplementItem[]; own: OwnSupplement[]; stacks: Stack[]
  onAdd: (items: SupplementItem[], stacks: Stack[]) => void; onClose: () => void
}) {
  const [q, setQ] = useState("")
  const [picked, setPicked] = useState<SupplementItem[]>([])
  const [whole, setWhole] = useState<string[]>([])
  // The page's list catches up in its own time, so ones added here show straight away.
  const [added, setAdded] = useState<OwnSupplement[]>([])
  const [pending, start] = useTransition()
  const on = new Set(has.map((i) => i.id))
  const theirs = [...own, ...added.filter((a) => !own.some((o) => o.id === a.id))].map((o) => ({ id: o.id, name: o.name, link: o.link_url }))
  const groups = [{ label: "Your own", items: theirs as { id: string; name: string; link?: string | null }[] }, ...GROUPS]
    .map((g) => ({ ...g, items: g.items.filter((s) => !on.has(s.id) && matches(s, q)) })).filter((g) => g.items.length)
  const shownStacks = stacks.filter((s) => matches(s, q))
  const name = q.trim()
  const known = [...theirs, ...GROUPS.flatMap((g) => g.items)].some((s) => s.name.toLowerCase() === name.toLowerCase())
  const n = picked.length + whole.length

  const toggle = (s: { id: string; name: string; link?: string | null }, v: boolean) =>
    setPicked((p) => (v ? [...p, newItem(s)] : p.filter((x) => x.id !== s.id)))

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add supplements</DialogTitle>
          <DialogDescription>Pick as many as you like. You set the doses next.</DialogDescription>
        </DialogHeader>
        <Input autoFocus placeholder="Search supplements" aria-label="Search supplements" value={q} maxLength={80} onChange={(e) => setQ(e.target.value)} />
        <div className="-mx-2 grid max-h-[min(24rem,50dvh)] gap-4 overflow-y-auto">
          {shownStacks.length ? (
            <Group label="Your stacks">
              {shownStacks.map((s) => (
                <Row key={s.id} checked={whole.includes(s.id)} onChange={(v) => setWhole((w) => (v ? [...w, s.id] : w.filter((x) => x !== s.id)))}>
                  <span className="flex -space-x-2">{s.items.slice(0, 3).map((i) => <SupplementIcon key={i.id} id={i.id} className="size-8 shadow-[0_0_0_2px_var(--popover)]" />)}</span>
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                </Row>
              ))}
            </Group>
          ) : null}
          {groups.map((g) => (
            <Group key={g.label} label={g.label}>
              {g.items.map((s) => (
                <Row key={s.id} checked={picked.some((p) => p.id === s.id)} onChange={(v) => toggle(s, v)}>
                  <SupplementIcon id={s.id} className="size-8" /><span className="min-w-0 flex-1 truncate">{s.name}</span>
                </Row>
              ))}
            </Group>
          ))}
          {name && !known ? (
            <Button
              variant="outline" className="mx-2 justify-start" disabled={pending}
              onClick={() => start(async () => {
                const res = await saveOwn(null, { name, link_url: "" })
                if (!res.own) { toast.error(res.error); return }
                setAdded((a) => [...a, res.own!]); toggle(res.own, true); setQ("")
              })}
            >
              {pending ? <Loader2 className="animate-spin" /> : <Plus />} <span className="truncate">Add “{name}” as your own</span>
            </Button>
          ) : null}
        </div>
        <DialogFooter>
          <Button
            disabled={!n || pending}
            onClick={() => {
              const chosen = stacks.filter((s) => whole.includes(s.id))
              // Stacks first, so their doses win over a bare one ticked as well.
              onAdd(addStack(chosen.reduce((all, s) => addStack(all, s.items), has), picked), chosen)
              onClose()
            }}
          >
            Add{n ? ` ${n}` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return <section><h3 className="mb-1 px-2 text-xs text-muted-foreground">{label}</h3>{children}</section>
}

function Row({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
      {children}<Checkbox checked={checked} onCheckedChange={(v) => onChange(v === true)} />
    </label>
  )
}
