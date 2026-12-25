"use client"

import { useState, useTransition } from "react"
import { Loader2, Pencil, Pill, Plus } from "lucide-react"
import { toast } from "sonner"
import { saveClientSupplements } from "@/app/(app)/nutrition/supplements/actions"
import { EmptyState } from "@/components/empty-state"
import { CopyNutritionLink } from "@/components/nutrition/copy-link"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { ClientDetail } from "@/lib/data/clients"
import { formatDay } from "@/lib/format"
import { addNotes, ANSWERS, byTimeOfDay, labelIn } from "@/lib/supplements"
import { SupplementRows } from "./supplement-rows"
import { SupplementsEditor } from "./supplements-editor"

/** What a client takes, on their Nutrition tab, and how they say they're getting on with it. */
export function ClientSupplements({ detail, showLink }: { detail: ClientDetail; /** When there's no food diary section to copy their link from. */ showLink: boolean }) {
  const [editing, setEditing] = useState(false)
  const { client, supplements: s } = detail
  const first = client.name.split(" ")[0]
  return (
    <section className="mb-7">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">Supplements</h3>
        {s.items.length ? (
          <div className="flex gap-2">
            {showLink ? <CopyNutritionLink name={client.name} link={detail.nutritionLink} /> : null}
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil /> Edit</Button>
          </div>
        ) : null}
      </div>
      {s.items.length ? (
        <div className="rounded-xl border border-hairline">
          <SupplementRows items={byTimeOfDay(s.items)} />
          {s.notes ? <p className="border-t border-hairline px-3.5 py-3 text-sm whitespace-pre-line text-muted-foreground">{s.notes}</p> : null}
          <div className="border-t border-hairline bg-muted/40 px-3.5 py-3 text-sm">
            {s.answer && s.answeredAt ? (
              <>
                <p><span className="text-muted-foreground">Taking them:</span> <span className="font-medium">{labelIn(ANSWERS, s.answer)}</span> <span className="text-muted-foreground">· {formatDay(s.answeredAt, detail.timezone)}</span></p>
                {s.answerNote ? <p className="mt-1 whitespace-pre-line">“{s.answerNote}”</p> : null}
              </>
            ) : <p className="text-muted-foreground">{first} hasn’t said how it’s going yet. They’re asked on the link you send them.</p>}
          </div>
        </div>
      ) : (
        <EmptyState icon={Pill} title="No supplements yet" size="compact" className="max-w-none rounded-lg border border-dashed border-hairline py-6" actions={<Button size="sm" variant="outline" onClick={() => setEditing(true)}><Plus /> Add supplements</Button>} />
      )}
      {editing ? <EditDialog detail={detail} first={first} onClose={() => setEditing(false)} /> : null}
    </section>
  )
}

function EditDialog({ detail, first, onClose }: { detail: ClientDetail; first: string; onClose: () => void }) {
  const [items, setItems] = useState(detail.supplements.items)
  const [notes, setNotes] = useState(detail.supplements.notes ?? "")
  const [pending, start] = useTransition()
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{first}’s supplements</DialogTitle>
          <DialogDescription>{first} sees these on their nutrition link.</DialogDescription>
        </DialogHeader>
        <SupplementsEditor
          items={items} onChange={setItems} own={detail.supplementOptions.own} stacks={detail.supplementOptions.stacks}
          onStacks={(used) => setNotes((n) => used.reduce((all, s) => addNotes(all || null, s.notes) ?? "", n))}
        />
        {items.length ? (
          <div className="grid gap-1.5">
            <Label htmlFor="supplement-notes">Notes for {first} (optional)</Label>
            <Textarea id="supplement-notes" maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Where to buy them, what to look for…" />
          </div>
        ) : null}
        <DialogFooter>
          <Button
            disabled={pending || (!items.length && !detail.supplements.items.length)}
            onClick={() => start(async () => {
              const res = await saveClientSupplements(detail.client.id, { items, notes })
              if (res.error) toast.error(res.error)
              else { toast.success("Supplements saved"); onClose() }
            })}
          >
            {pending ? <Loader2 className="animate-spin" /> : null} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
