"use client"

import { useState, useTransition } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { saveOwn } from "@/app/(app)/nutrition/supplements/actions"
import { Button } from "@/components/ui/button"
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { BackLink } from "./supplement-info"
import type { OwnSupplement } from "@/lib/supplements"

/** Changes a supplement of the coach's own. The inside of the library's dialog. */
export function OwnForm({ own, onClose }: { own: OwnSupplement; onClose: () => void }) {
  const [name, setName] = useState(own.name)
  const [link, setLink] = useState(own.link_url ?? "")
  const [pending, start] = useTransition()
  return (
    <>
      <DialogHeader>
        <BackLink onClick={onClose} />
        <DialogTitle>Edit supplement</DialogTitle>
        <DialogDescription>Plans and clients that already have it keep the name they were given.</DialogDescription>
      </DialogHeader>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          start(async () => {
            const res = await saveOwn(own.id, { name, link_url: link })
            if (res.error) toast.error(res.error)
            else { toast.success("Saved"); onClose() }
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
          <Button type="submit" disabled={pending || !name.trim()}>{pending ? <Loader2 className="animate-spin" /> : null} Save</Button>
        </DialogFooter>
      </form>
    </>
  )
}
