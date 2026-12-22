"use client"

import { useState, type RefObject } from "react"
import { Copy, Loader2, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { addMeetLink, dropMeetDraft } from "@/app/(app)/calendar/actions"
import type { EventDraft } from "./event-dialog"

const MeetIcon = () => <img src="/icons/googlemeet.png" alt="" className="size-5 shrink-0" />

/**
 * How to join an event's call: a Google Meet made here and now, or a link from anywhere else. One or the
 * other, so once there's a Meet link there's nowhere to paste another until it's taken off.
 */
export function VideoCall({ draft, googleConnected, draftIdRef, onBusy }: {
  draft: EventDraft
  googleConnected: boolean
  /** Where the form keeps the ID of a new event whose link is already made. */
  draftIdRef: RefObject<string | null>
  onBusy: (busy: boolean) => void
}) {
  const [meet, setMeet] = useState<{ link: string; draftId?: string } | null>(draft.googleMeet && draft.meetUrl ? { link: draft.meetUrl } : null)
  const [link, setLink] = useState(draft.googleMeet ? "" : draft.meetUrl ?? "")
  const [making, setMaking] = useState(false)

  const make = async (form: HTMLFormElement) => {
    const f = new FormData(form)
    const text = (name: string) => String(f.get(name) ?? "")
    setMaking(true)
    onBusy(true)
    const res = await addMeetLink({ eventId: draft.id, title: text("title"), date: text("date"), start: text("start"), minutes: Number(text("minutes")) })
      .catch(() => ({ error: "Couldn't make a Meet link. Please try again." }) as Awaited<ReturnType<typeof addMeetLink>>)
    // Closed while Google was still making it.
    if (!form.isConnected) { if (res.draftId) dropMeetDraft(res.draftId).catch(() => {}); return }
    setMaking(false)
    onBusy(false)
    if (res.link) {
      draftIdRef.current = res.draftId ?? null
      setMeet({ link: res.link, draftId: res.draftId })
    } else if (res.pending) toast.info("Google is still making the link. It'll show on the event in a moment.")
    else toast.error(res.error)
  }

  const remove = () => {
    if (meet?.draftId) dropMeetDraft(meet.draftId).catch(() => {})
    draftIdRef.current = null
    setMeet(null)
  }

  if (meet) {
    return (
      <div className="grid gap-1.5" role="group" aria-labelledby="call-label">
        <span id="call-label" className="text-sm leading-none font-medium">Video call</span>
        <input type="hidden" name="meet_url" value={meet.link} />
        {meet.draftId ? <input type="hidden" name="meet_draft" value={meet.draftId} /> : null}
        <div className="flex items-center gap-2.5 rounded-lg border border-input py-1.5 pr-1.5 pl-2.5">
          <MeetIcon />
          <div className="min-w-0 flex-1 text-sm leading-tight">
            <p className="font-medium">Google Meet</p>
            <a href={meet.link} target="_blank" rel="noreferrer" className="block truncate text-xs text-muted-foreground hover:underline">{meet.link.replace(/^https:\/\//, "")}</a>
          </div>
          <Button type="button" size="icon-sm" variant="ghost" aria-label="Copy Meet link" title="Copy link" onClick={() => navigator.clipboard.writeText(meet.link).then(() => toast.success("Link copied"), () => toast.error("Couldn't copy the link."))}><Copy /></Button>
          <Button type="button" size="icon-sm" variant="ghost" aria-label="Remove Google Meet" title="Remove" onClick={remove}><X /></Button>
        </div>
      </div>
    )
  }

  return (
    <div className="grid gap-1.5">
      <Label htmlFor="meet_url">Video call</Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        {googleConnected && !link ? (
          <Button type="button" variant="outline" disabled={making} onClick={(e) => make(e.currentTarget.form!)}>
            {making ? <Loader2 className="animate-spin" /> : <MeetIcon />} {making ? "Adding Google Meet…" : "Add Google Meet"}
          </Button>
        ) : null}
        <Input id="meet_url" name="meet_url" type="url" disabled={making} value={link} onChange={(e) => setLink(e.target.value)} placeholder={googleConnected ? "or paste another link" : "https://zoom.us/j/…"} className="flex-1" />
      </div>
      {!googleConnected ? <p className="text-xs text-muted-foreground">Connect Google in Settings and Practice can create Meet links for you.</p> : null}
    </div>
  )
}
