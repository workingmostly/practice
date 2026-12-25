"use client"

import { useActionState, useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { Loader2, Trash2, Video } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { cancelEvent, createEvent, dropMeetDraft, updateEvent } from "@/app/(app)/calendar/actions"
import { VideoCall } from "./video-call"

export type EventDraft = {
  id?: string
  title?: string
  kind: "session" | "check_in" | "consult" | "other"
  clientId: string | null
  date: string
  start: string
  minutes?: number
  allDay?: boolean
  location?: string | null
  meetUrl?: string | null
  /** The link is a Google Meet that belongs to the event, rather than one someone pasted. */
  googleMeet?: boolean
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
  const [kind, setKind] = useState(draft.kind)
  /** Checking they mean to cancel it, in place of the buttons. */
  const [asking, setAsking] = useState(false)
  const [making, setMaking] = useState(false)
  // A Meet link made for an event that isn't saved yet: Google holds a draft of it, to take away if it never is.
  const draftIdRef = useRef<string | null>(null)
  const close = () => {
    if (draftIdRef.current) dropMeetDraft(draftIdRef.current).catch(() => {})
    draftIdRef.current = null
    onClose()
  }
  const minutes = draft.minutes ?? (draft.kind === "check_in" ? 30 : 60)

  useEffect(() => {
    if (state?.ok) { draftIdRef.current = null; if (state.warning) toast.warning(state.warning); else toast.success(draft.id ? "Event updated" : "Event added"); onClose() }
    else if (state?.error) toast.error(state.error)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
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
                <option value="consult">Consult</option>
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
          <VideoCall draft={draft} googleConnected={googleConnected} draftIdRef={draftIdRef} onBusy={setMaking} />
          <div className="grid gap-1.5">
            <Label htmlFor="notes">Notes{googleConnected ? <span className="font-normal text-muted-foreground"> (only in Practice)</span> : null}</Label>
            <Textarea id="notes" name="notes" defaultValue={draft.notes ?? ""} className="min-h-20" />
          </div>
          {asking ? (
            <div role="group" aria-label="Cancel this event?" className="flex flex-wrap items-center gap-2 pt-1">
              <p className="mr-auto text-sm font-medium">Cancel this event?</p>
              <Button type="button" variant="ghost" autoFocus onClick={() => setAsking(false)}>Keep it</Button>
              <Button
                type="button" variant="destructive" disabled={cancelling}
                onClick={() => start(async () => { const r = await cancelEvent(draft.id!); if (r.error) toast.error(r.error); else toast.success("Event cancelled"); onClose() })}
              >
                {cancelling ? <Loader2 className="animate-spin" /> : null} Cancel event
              </Button>
            </div>
          ) : (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {draft.id ? (
              <Button type="button" variant="ghost" className="text-destructive" onClick={() => setAsking(true)}><Trash2 /> Cancel event</Button>
            ) : null}
            {draft.meetUrl ? <Button type="button" variant="outline" asChild><a href={draft.meetUrl} target="_blank" rel="noreferrer"><Video /> Join</a></Button> : null}
            {draft.checkInId ? <Button type="button" variant="outline" asChild><Link href={`/check-ins/${draft.checkInId}`}>Check-in notes</Link></Button> : null}
            <Button type="submit" disabled={pending || making} className="ml-auto">
              {pending ? <Loader2 className="animate-spin" /> : null} {draft.id ? "Save" : "Add event"}
            </Button>
          </div>
          )}
        </form>
      </DialogContent>
    </Dialog>
  )
}
