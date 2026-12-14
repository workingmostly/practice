"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { Loader2, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { deleteCheckIn, saveCheckIn } from "@/app/(app)/check-ins/actions"

/** Notes save themselves a moment after you stop typing. */
function useAutosave(id: string, field: "notes" | "transcript", initial: string) {
  const [value, setValue] = useState(initial)
  const [saved, setSaved] = useState(initial)
  const [saving, setSaving] = useState(false)
  const latest = useRef(value)
  useEffect(() => {
    latest.current = value
    if (value === saved) return
    const t = setTimeout(async () => {
      setSaving(true)
      try {
        await saveCheckIn(id, { [field]: value })
        setSaved(value)
      } catch {
        toast.error("Couldn't save. Check your connection.")
      } finally {
        setSaving(false)
      }
    }, 800)
    return () => clearTimeout(t)
  }, [id, field, value, saved])
  const status = saving ? "Saving…" : value !== saved ? "Editing…" : "Saved"
  return { value, setValue, status }
}

export function CheckInEditor({ id, notes, transcript, transcriptSource, status }: {
  id: string; notes: string; transcript: string; transcriptSource: string | null; status: string
}) {
  const n = useAutosave(id, "notes", notes)
  const t = useAutosave(id, "transcript", transcript)
  const [showTranscript, setShowTranscript] = useState(Boolean(transcript))
  const [s, setS] = useState(status)
  const [pending, start] = useTransition()

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          aria-label="Status"
          className="w-40"
          value={s}
          disabled={pending}
          onChange={(e) => {
            const v = e.target.value
            setS(v)
            start(async () => { await saveCheckIn(id, { status: v }); toast.success("Status updated") })
          }}
        >
          <option value="upcoming">Upcoming</option>
          <option value="to_review">To review</option>
          <option value="done">Done</option>
          <option value="missed">Missed</option>
        </NativeSelect>
        {s !== "done" ? (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => { setS("done"); start(async () => { await saveCheckIn(id, { status: "done" }); toast.success("Marked as done") }) }}>
            {pending ? <Loader2 className="animate-spin" /> : null} Mark as done
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          className="ml-auto text-destructive"
          onClick={() => { if (confirm("Delete this check-in and its notes?")) start(() => deleteCheckIn(id)) }}
        >
          <Trash2 /> Delete
        </Button>
      </div>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Notes</h2>
          <span className="text-xs text-muted-foreground">{n.status}</span>
        </div>
        <Textarea
          value={n.value}
          onChange={(e) => n.setValue(e.target.value)}
          placeholder={"How did the week go?\nWins, struggles, adherence, weight and energy\nChanges to the program or nutrition\nActions for next week"}
          className="min-h-72 text-[15px] leading-relaxed"
        />
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Transcript</h2>
          {showTranscript ? <span className="text-xs text-muted-foreground">{transcriptSource === "google_meet" ? "From Google Meet" : t.status}</span> : null}
        </div>
        {showTranscript ? (
          <Textarea
            value={t.value}
            onChange={(e) => t.setValue(e.target.value)}
            placeholder="Paste the call transcript here."
            className="min-h-60 font-mono text-xs leading-relaxed"
            readOnly={transcriptSource === "google_meet"}
          />
        ) : (
          <div className="rounded-xl border border-dashed border-hairline px-4 py-5 text-sm text-muted-foreground">
            When Google is connected, Practice attaches the Meet transcript here after the call.{" "}
            <button className="underline" onClick={() => setShowTranscript(true)}>Paste one yourself</button>
          </div>
        )}
      </section>
    </div>
  )
}
