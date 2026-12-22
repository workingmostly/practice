"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { addToFolder, saveFolder } from "@/app/(app)/content/actions"

/** Names a new folder, or changes one. A new one opens, unless it's being made to put `contentId` in. */
export function FolderDialog({ folder, contentId, onClose }: { folder?: { id: string; name: string; description: string | null }; contentId?: string; onClose: () => void }) {
  const router = useRouter()
  const [name, setName] = useState(folder?.name ?? "")
  const [description, setDescription] = useState(folder?.description ?? "")
  const [pending, start] = useTransition()

  const save = () => start(async () => {
    const res = await saveFolder({ id: folder?.id, name, description })
    if (res.error || !res.id) { toast.error(res.error); return }
    if (contentId) {
      const added = await addToFolder(res.id, [contentId])
      if (added.error) toast.error(added.error)
      else toast.success(`Added to ${name.trim()}`)
    } else if (!folder) router.push(`/content/folders/${res.id}`)
    onClose()
  })

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{folder ? "Edit folder" : "New folder"}</DialogTitle>
          <DialogDescription>Clients you share it with see the name and description.</DialogDescription>
        </DialogHeader>
        <form id="folder" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save() }}>
          <div className="grid gap-1.5">
            <Label htmlFor="f-name">Name</Label>
            <Input id="f-name" autoFocus required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Getting started" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="f-description">Description (optional)</Label>
            <Textarea id="f-description" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Watch these before your first session." />
          </div>
        </form>
        <DialogFooter>
          <Button type="submit" form="folder" disabled={pending || !name.trim()}>{pending ? <Loader2 className="animate-spin" /> : null} {folder ? "Save" : "Create folder"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
