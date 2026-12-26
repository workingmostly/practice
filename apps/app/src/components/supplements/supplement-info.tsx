"use client"

import { useState, useTransition } from "react"
import { ArrowLeft, ArrowUpRight, Loader2, Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { deleteOwn } from "@/app/(app)/nutrition/supplements/actions"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { INFO } from "@/lib/supplement-info"
import { GROUPS, readMore, type OwnSupplement } from "@/lib/supplements"
import { SupplementIcon } from "./supplement-icon"

/** On its own, for one that's already in a plan. */
export function SupplementInfoDialog({ onClose, ...about }: { id: string; name: string; link?: string | null; onClose: () => void }) {
  return <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent className="sm:max-w-md"><SupplementInfo {...about} /></DialogContent></Dialog>
}

/** What a supplement is, in short, with the full thing on Examine. The inside of a dialog. The coach's own can be changed from the library. */
export function SupplementInfo({ id, name, link, own, onEdit, onBack }: {
  id: string; name: string; link?: string | null; own?: OwnSupplement; onEdit?: () => void; /** Back to the library it was opened from. */ onBack?: () => void
}) {
  const group = GROUPS.find((g) => g.items.some((s) => s.id === id))?.label
  const [pending, start] = useTransition()
  const [removing, setRemoving] = useState(false)
  const info = INFO[id], more = readMore({ id, link: own?.link_url ?? link })
  return (
    <>
      <DialogHeader>
        {onBack ? <BackLink onClick={onBack} /> : null}
        <div className="flex items-center gap-3.5">
          <SupplementIcon id={id} className="size-14" />
          <div className="min-w-0">
            <DialogTitle className="text-lg">{name}</DialogTitle>
            <DialogDescription>{own || !group ? "Added by you" : group}</DialogDescription>
          </div>
        </div>
      </DialogHeader>
      {removing ? <p className="text-sm text-muted-foreground">Remove it from your library? Plans and clients that have it keep it.</p> : null}
      {info ? (
        <dl className="grid gap-3.5 text-sm">
          {([["What it is", info.what], ["What it’s used for", info.why], ["Worth knowing", info.know]] as const).map(([label, text]) => (
            <div key={label}><dt className="font-medium">{label}</dt><dd className="mt-0.5 text-pretty text-muted-foreground">{text}</dd></div>
          ))}
        </dl>
      ) : null}
      {removing ? (
        <DialogFooter>
          <Button variant="ghost" autoFocus onClick={() => setRemoving(false)}>Keep it</Button>
          <Button
            variant="destructive" disabled={pending}
            onClick={() => start(async () => {
              const res = await deleteOwn(id)
              if (res.error) toast.error(res.error)
              else { toast.success("Removed"); onBack?.() }
            })}
          >{pending ? <Loader2 className="animate-spin" /> : null} Remove</Button>
        </DialogFooter>
      ) : own || more ? (
        <DialogFooter>
          {own ? (
            <>
              <Button variant="ghost" className="sm:mr-auto" onClick={() => setRemoving(true)}><Trash2 /> Remove</Button>
              <Button variant="outline" onClick={onEdit}><Pencil /> Edit</Button>
            </>
          ) : null}
          {more ? <Button variant={own ? "outline" : "default"} asChild><a href={more} target="_blank" rel="noreferrer">{own ? "Read more" : "Read more on Examine"} <ArrowUpRight /></a></Button> : null}
        </DialogFooter>
      ) : null}
    </>
  )
}

export const BackLink = ({ onClick }: { onClick: () => void }) => <button type="button" onClick={onClick} className="mb-2 flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" /> All supplements</button>
