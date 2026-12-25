"use client"

import { useState, useTransition } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { saveOwn } from "@/app/(app)/nutrition/supplements/actions"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { OwnSupplement } from "@/lib/supplements"

/** Add or change a supplement of the coach's own. */
export function OwnDialog({ own, onClose }: { own?: OwnSupplement; onClose: () => void }) {
  const [name, setName] = useState(own?.name ?? "")
  const [link, setLink] = useState(own?.link_url ?? "")
  const [pending, start] = useTransition()
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{own ? "Edit supplement" : "Add your own supplement"}</DialogTitle>
          <DialogDescription>It joins your library, to use in stacks and with clients.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            start(async () => {
              const res = await saveOwn(own?.id ?? null, { name, link_url: link })
              if (res.error) toast.error(res.error)
              else { toast.success(own ? "Saved" : "Added to your library"); onClose() }
            })
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="own-name">Name</Label>
            <Input id="own-name" autoFocus required maxLength={80} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} placeholder="Tart cherry" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="own-link">Link to read more (optional)</Label>
            <Input id="own-link" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending || !name.trim()}>{pending ? <Loader2 className="animate-spin" /> : null} {own ? "Save" : "Add"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
