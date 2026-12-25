"use client"

import { useState, useTransition } from "react"
import { Loader2, SearchX } from "lucide-react"
import { toast } from "sonner"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"

/** Tick some things from a list: clients to share with, or content for a folder. */
export function PickDialog({ title, description, options, search, verb, empty, onPick, onClose }: {
  title: string; description: string; options: { id: string; name: string; note?: string }[]; search: string; verb: string
  /** Shown when there's nothing to pick from at all. */
  empty: React.ReactNode
  onPick: (ids: string[]) => Promise<void>; onClose: () => void
}) {
  const [picked, setPicked] = useState<string[]>([])
  const [q, setQ] = useState("")
  const [pending, start] = useTransition()
  const shown = options.filter((o) => o.name.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {options.length ? (
          <>
            <Input placeholder={search} aria-label={search} value={q} onChange={(e) => setQ(e.target.value)} />
            <ul className="max-h-72 overflow-y-auto">
              {shown.map((o) => (
                <li key={o.id}>
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                    <Checkbox checked={picked.includes(o.id)} onCheckedChange={(v) => setPicked((p) => (v ? [...p, o.id] : p.filter((x) => x !== o.id)))} />
                    <span className="min-w-0 flex-1 truncate">{o.name}</span>
                    {o.note ? <span className="shrink-0 text-xs text-muted-foreground">{o.note}</span> : null}
                  </label>
                </li>
              ))}
              {!shown.length ? <li><EmptyState icon={SearchX} title="Nothing matches" size="compact" className="py-5" /></li> : null}
            </ul>
          </>
        ) : empty}
        <DialogFooter>
          <Button
            disabled={!picked.length || pending}
            onClick={() => start(async () => {
              try { await onPick(picked); onClose() } catch { toast.error("Couldn't save that. Please try again.") }
            })}
          >
            {pending ? <Loader2 className="animate-spin" /> : null} {verb}{picked.length ? ` ${picked.length}` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
