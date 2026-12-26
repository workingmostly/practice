"use client"

import { useState, useTransition } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { answerSupplements } from "@/app/n/[token]/actions"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ANSWERS, inLibrary, toItems, WHEN, type Answer, type SharedSupplements } from "@/lib/supplements"
import { cn } from "@/lib/utils"
import { SupplementRows } from "./supplement-rows"

/** A client's supplements on their nutrition link, and one question: how are they getting on? They answer once, and change it when it changes. */
export function MySupplements({ token, supplements: s }: { token: string; supplements: SharedSupplements }) {
  const items = toItems(s.items)
  const [answer, setAnswer] = useState(s.answer as Answer | null)
  const [sent, setSent] = useState(s.answer_note ?? "")
  const [note, setNote] = useState(sent)
  const [pending, start] = useTransition()
  if (!items.length) return null

  const send = (to: Answer, words: string) => {
    const before = answer
    setAnswer(to)
    start(async () => {
      const { error } = await answerSupplements(token, to, words)
      if (error) { setAnswer(before); toast.error(error); return }
      setSent(words)
      toast.success("Your coach can see that now")
    })
  }

  return (
    <section>
      <div className="rounded-2xl border border-hairline">
        {WHEN.map((w) => ({ ...w, items: items.filter((i) => i.when === w.value) })).filter((w) => w.items.length).map((w) => (
          <div key={w.value} className="border-b border-hairline">
            <h3 className="px-3 pt-3 text-xs font-medium text-muted-foreground">{w.label}</h3>
            <SupplementRows items={w.items} when={false} />
          </div>
        ))}
        {s.notes ? <p className="border-b border-hairline px-4 py-3 text-sm whitespace-pre-line text-muted-foreground">{s.notes}</p> : null}
        <div className="grid gap-2.5 p-4">
          <p id="getting-on" className="text-sm font-medium">How are you getting on with these?</p>
          <div role="group" aria-labelledby="getting-on" className="grid grid-cols-[repeat(3,minmax(max-content,1fr))] gap-1.5">
            {ANSWERS.map((a) => (
              <button
                key={a.value} type="button" aria-pressed={answer === a.value} disabled={pending} onClick={() => { if (answer !== a.value) send(a.value, sent) }}
                className={cn("h-10 rounded-lg border border-border px-2 text-[13px] font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50", answer === a.value && "border-foreground bg-foreground text-background hover:bg-foreground")}
              >{a.label}</button>
            ))}
          </div>
          {answer ? (
            <>
              <Textarea aria-label="Add a note for your coach" placeholder="Add a note for your coach (optional)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="min-h-16" />
              {note.trim() !== sent.trim() ? <Button size="sm" className="justify-self-start" disabled={pending} onClick={() => send(answer, note.trim())}>{pending ? <Loader2 className="animate-spin" /> : null} {note.trim() ? "Send note" : "Remove note"}</Button> : null}
            </>
          ) : null}
        </div>
      </div>
      <p className="mt-2.5 text-xs text-pretty text-muted-foreground">
        Check with your GP or pharmacist before you start if you’re pregnant, have a health condition or take medication.
        {items.some((i) => inLibrary(i.id)) ? " Tap a name to read the research on Examine." : ""}
      </p>
    </section>
  )
}
