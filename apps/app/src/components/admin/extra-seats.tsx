"use client"

import { useState, useTransition } from "react"
import { Loader2, Minus, Plus } from "lucide-react"
import { toast } from "sonner"
import { setExtraSeats } from "@/app/(app)/admin/actions"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FREE_CLIENTS } from "@/lib/plan"

/** A coach's seats in the accounts list, and giving them more for free. */
export function ExtraSeats({ workspaceId, name, active, extra, paid }: { workspaceId: string; name: string; active: number; extra: number; paid: number | null }) {
  const [open, setOpen] = useState(false)
  const [seats, setSeats] = useState(extra)
  const [pending, start] = useTransition()
  const free = FREE_CLIENTS + extra
  const count = Math.min(Math.max(seats, 0), 500)
  return (
    <>
      <Button size="sm" variant="ghost" className="h-auto w-24 shrink-0 flex-col items-end gap-0 px-2 py-1 text-xs font-normal text-muted-foreground" onClick={() => { setSeats(extra); setOpen(true) }} aria-label={`Seats for ${name}: ${active} of ${free + (paid ?? 0)} taken. Give extra seats`}>
        <span><span className="font-medium text-foreground tabular-nums">{active} of {Math.max(free + (paid ?? 0), active)}</span> seats</span>
        <span>{paid ? `${paid} paid` : extra ? `${extra} extra` : "Free"}</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Extra seats for {name}</DialogTitle>
            <DialogDescription>Free, on top of the {FREE_CLIENTS} everyone gets. They don’t turn on Pro.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center gap-5 py-4">
            <Button type="button" size="icon" variant="outline" className="rounded-full" aria-label="One fewer" disabled={count <= 0} onClick={() => setSeats(count - 1)}><Minus /></Button>
            <input
              type="number" inputMode="numeric" min={0} max={500} value={seats} aria-label="Extra seats"
              onChange={(e) => setSeats(Math.min(Math.max(Math.floor(Number(e.target.value)) || 0, 0), 500))}
              className="w-24 [appearance:textfield] rounded-lg bg-transparent text-center text-5xl font-semibold tracking-tight tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-inner-spin-button]:appearance-none"
            />
            <Button type="button" size="icon" variant="outline" className="rounded-full" aria-label="One more" disabled={count >= 500} onClick={() => setSeats(count + 1)}><Plus /></Button>
          </div>
          <p className="text-center text-sm text-muted-foreground">
            {FREE_CLIENTS + count} free seats in all. {active > FREE_CLIENTS + count && !paid ? `They have ${active} active clients, so they can’t add more.` : paid ? "Their next bill changes to match." : ""}
          </p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={pending || count === extra} onClick={() => start(async () => {
              const res = await setExtraSeats({ workspaceId, seats: count })
              if (res.error) { toast.error(res.error); return }
              toast.success(`${name} now has ${FREE_CLIENTS + count} free seats`)
              setOpen(false)
            })}>{pending ? <Loader2 className="animate-spin" /> : null} Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
