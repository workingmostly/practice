"use client"

import { useActionState, useEffect, useState, useTransition } from "react"
import Link from "next/link"
import { Loader2, Trash2, Video } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { cancelEvent, createEvent, updateEvent } from "@/app/(app)/calendar/actions"

export type EventDraft = {
  id?: string
  title?: string
  kind: "session" | "check_in" | "other"
  clientId: string | null
  date: string
  start: string
  minutes?: number
  allDay?: boolean
  location?: string | null
  meetUrl?: string | null
  notes?: string | null
  checkInId?: string | null
  source?: string
}

const DURATIONS = [15, 30, 45, 60, 75, 90, 120]

export function EventDialog({ draft, clients, googleConnected, onClose }: {
  draft: EventDraft
  clients: { id: string; name: string }[]
  googleConnected: boolean
  onClose: () => void
}) {
  const [state, action, pending] = useActionState(draft.id ? updateEvent.bind(null, draft.id) : createEvent, null)
  const [cancelling, start] = useTransition()
  // A Meet link is offered for any event, and ticked to begin with for new check-ins.
  const [kind, setKind] = useState(draft.kind)
  const [meet, setMeet] = useState<boolean | null>(null)
  const [link, setLink] = useState(draft.meetUrl ?? "")
  const minutes = draft.minutes ?? (draft.kind === "check_in" ? 30 : 60)

  useEffect(() => {
    if (state?.ok) { if (state.warning) toast.warning(state.warning); else toast.success(draft.id ? "Event updated" : "Event added"); onClose() }
    else if (state?.error) toast.error(state.error)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{draft.id ? "Edit event" : "New event"}</DialogTitle>
          <DialogDescription>
            {draft.source === "google" ? "From Google Calendar. Changes sync back." : "Sessions and check-ins with a client show on their profile."}
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="kind">Type</Label>
              <NativeSelect id="kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value as EventDraft["kind"])}>
                <option value="session">In-person session</option>
                <option value="check_in">Check-in</option>
                <option value="other">Other</option>
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="client_id">Client</Label>
              <NativeSelect id="client_id" name="client_id" defaultValue={draft.clientId ?? ""}>
                <option value="">No client</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </NativeSelect>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="title">Title</Label>
            <Input id="title" name="title" defaultValue={draft.title ?? ""} placeholder="Leave blank to name it after the client" maxLength={1024} />
          </div>
          <div className="grid grid-cols-[1fr_auto_auto] gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="date">Date</Label>
              <Input id="date" name="date" type="date" required defaultValue={draft.date} />
            </div>
            {draft.allDay ? (
              <>
                <input type="hidden" name="all_day" value="1" />
                <input type="hidden" name="start" value="00:00" />
                <input type="hidden" name="minutes" value={minutes} />
                <p className="self-end pb-2 text-sm text-muted-foreground">{minutes >= 2160 ? `All day, ${Math.round(minutes / 1440)} days` : "All day"}</p>
              </>
            ) : <>
            <div className="grid gap-1.5">
              <Label htmlFor="start">Start</Label>
              <Input id="start" name="start" type="time" required step={300} defaultValue={draft.start} className="w-28" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="minutes">Length</Label>
              <NativeSelect id="minutes" name="minutes" defaultValue={String(minutes)} className="w-28">
                {[...new Set([...DURATIONS, minutes])].sort((a, b) => a - b).map((m) => (
                  <option key={m} value={m}>{m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`}</option>
                ))}
              </NativeSelect>
            </div>
            </>}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="location">Location</Label>
            <Input id="location" name="location" defaultValue={draft.location ?? ""} placeholder="Gym, park, address…" maxLength={1024} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="meet_url">Video call link</Label>
            <Input id="meet_url" name="meet_url" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://meet.google.com/…" />
            {googleConnected && !link ? (
              <label className="flex items-center gap-2 text-sm">
                <Checkbox name="add_meet" checked={meet ?? (!draft.id && kind === "check_in")} onCheckedChange={(v) => setMeet(v === true)} />
                Create a Google Meet link
              </label>
            ) : null}
            {!googleConnected ? <p className="text-xs text-muted-foreground">Connect Google in Settings and Practice can create Meet links for you.</p> : null}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="notes">Notes{googleConnected ? <span className="font-normal text-muted-foreground"> (only in Practice)</span> : null}</Label>
            <Textarea id="notes" name="notes" defaultValue={draft.notes ?? ""} className="min-h-20" />
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {draft.id ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                disabled={cancelling}
                onClick={() => { if (confirm("Cancel this event?")) start(async () => { const r = await cancelEvent(draft.id!); if (r.error) toast.error(r.error); else toast.success("Event cancelled"); onClose() }) }}
              >
                {cancelling ? <Loader2 className="animate-spin" /> : <Trash2 />} Cancel event
              </Button>
            ) : null}
            {draft.meetUrl ? <Button type="button" variant="outline" asChild><a href={draft.meetUrl} target="_blank" rel="noreferrer"><Video /> Join</a></Button> : null}
            {draft.checkInId ? <Button type="button" variant="outline" asChild><Link href={`/check-ins/${draft.checkInId}`}>Check-in notes</Link></Button> : null}
            <Button type="submit" disabled={pending} className="ml-auto">
              {pending ? <Loader2 className="animate-spin" /> : null} {draft.id ? "Save" : "Add event"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
