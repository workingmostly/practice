"use client"

import { useState, useTransition } from "react"
import { Loader2, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { NativeSelect } from "@/components/ui/native-select"
import { logCheckIn } from "@/app/(app)/check-ins/actions"

export function LogCheckIn({ clients }: { clients: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false)
  const [client, setClient] = useState("")
  const [pending, start] = useTransition()
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}><Plus /> Log check-in</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Log a check-in</DialogTitle>
            <DialogDescription>For a check-in by message or form. To book a call, use the calendar.</DialogDescription>
          </DialogHeader>
          <NativeSelect aria-label="Client" value={client} onChange={(e) => setClient(e.target.value)}>
            <option value="">Choose a client</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </NativeSelect>
          <Button disabled={!client || pending} onClick={() => start(() => logCheckIn(client))}>
            {pending ? <Loader2 className="animate-spin" /> : null} Start notes
          </Button>
        </DialogContent>
      </Dialog>
    </>
  )
}
