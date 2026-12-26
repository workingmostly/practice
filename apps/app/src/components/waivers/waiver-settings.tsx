"use client"

import { useState, useTransition } from "react"
import { Eye, Loader2, MousePointerClick, Plus, Signature, X } from "lucide-react"
import { toast } from "sonner"
import { saveWaiver } from "@/app/(app)/settings/waiver-actions"
import { CoachPage, coachCard } from "@/components/profile/coach-page"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { ProfileTheme } from "@/lib/profile-theme"
import { MAX_QUESTIONS, waiverConsent, waiverParty, waiverRights, type Question } from "@/lib/waivers"
import { cn } from "@/lib/utils"
import { WaiverForm } from "./waiver-form"

type Wording = { agreement: string; questions: Question[]; /** Clients draw their signature, as well as typing their name. */ draw: boolean }

const WAYS = [
  { draw: false, icon: MousePointerClick, title: "Tap Sign", detail: "They type their name and tap a button." },
  { draw: true, icon: Signature, title: "Draw a signature", detail: "They type their name, then sign with a finger or mouse." },
]

/** Settings → Waiver: the questions and agreement clients sign. `live`: the coach has already chosen to use it. */
export function WaiverSettings({ practice, logo, theme, initial, live, owner }: { practice: string; logo: string | null; theme: ProfileTheme; initial: Wording; live: boolean; owner: boolean }) {
  const [saved, setSaved] = useState(initial)
  const [v, setV] = useState(initial)
  const [preview, setPreview] = useState(false)
  const [pending, start] = useTransition()
  const dirty = JSON.stringify(v) !== JSON.stringify(saved)
  const setQ = (id: string, text: string) => setV({ ...v, questions: v.questions.map((q) => (q.id === id ? { ...q, text } : q)) })
  const clean = { draw: v.draw, agreement: v.agreement.trim(), questions: v.questions.filter((q) => q.text.trim()) }

  return (
    <>
    <form className="grid gap-8" onSubmit={(e) => {
      e.preventDefault()
      start(async () => {
        const res = await saveWaiver(clean)
        if (res.error) { toast.error(res.error); return }
        setV(clean)
        setSaved(clean)
        toast.success(live ? "Saved. Clients who’ve already signed don’t need to again." : "Your waiver’s ready. Copy each client’s link from their profile.")
      })
    }}>
      <fieldset disabled={!owner} className="grid gap-8">
        <div>
          <h3 className="text-sm font-semibold">Health questions</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">Clients answer yes or no, and add detail to a yes. You’re told if there’s anything to talk through.</p>
          <ul className="mt-3 grid gap-2">
            {v.questions.map((q, i) => (
              <li key={q.id} className="flex items-center gap-1">
                <Input value={q.text} maxLength={300} aria-label={`Question ${i + 1}`} autoFocus={!q.text} onChange={(e) => setQ(q.id, e.target.value)} />
                <Button type="button" size="icon" variant="ghost" className="shrink-0 text-muted-foreground" aria-label={`Remove question ${i + 1}`} onClick={() => setV({ ...v, questions: v.questions.filter((x) => x.id !== q.id) })}><X /></Button>
              </li>
            ))}
          </ul>
          <Button type="button" size="sm" variant="outline" className="mt-2.5" disabled={v.questions.length >= MAX_QUESTIONS} onClick={() => setV({ ...v, questions: [...v.questions, { id: crypto.randomUUID(), text: "" }] })}><Plus /> Add question</Button>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="w-agreement" className="text-sm font-semibold">Agreement</Label>
          <Textarea id="w-agreement" className="min-h-72 leading-relaxed" maxLength={10000} value={v.agreement} onChange={(e) => setV({ ...v, agreement: e.target.value })} />
          <div className="mt-1 rounded-lg bg-muted/60 px-3.5 py-3 text-sm">
            <p className="text-muted-foreground">Always added at the end, because UK law doesn’t let a waiver remove these rights, and so clients know who it’s with:</p>
            <p className="mt-1.5">{waiverRights(practice)}</p>
            <p className="mt-1.5">{waiverParty(practice)}</p>
          </div>
        </div>

        <div role="radiogroup" aria-labelledby="w-sign">
          <h3 id="w-sign" className="text-sm font-semibold">How clients sign</h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {WAYS.map(({ draw, icon: Icon, title, detail }) => (
              <label key={title} className={cn("flex cursor-pointer gap-3 rounded-lg border px-3.5 py-3 text-sm transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 has-disabled:cursor-default", v.draw === draw ? "border-foreground" : "hover:bg-muted/50")}>
                <input type="radio" name="w-sign" className="sr-only" checked={v.draw === draw} onChange={() => setV({ ...v, draw })} />
                <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", v.draw !== draw && "text-muted-foreground")} />
                <span><span className="block font-medium">{title}</span><span className="mt-0.5 block text-muted-foreground">{detail}</span></span>
              </label>
            ))}
          </div>
        </div>
      </fieldset>

      <div className="grid gap-3">
        <p className="text-sm text-muted-foreground">This wording is a starting point, not legal advice. The waiver is yours, between you and your clients, so check it and make sure your insurer is happy with it before you use it.</p>
        <div className="flex gap-2">
          {owner ? <Button type="submit" disabled={pending || !clean.agreement || (live && !dirty)}>{pending ? <Loader2 className="animate-spin" /> : null} {live ? "Save changes" : "Use this waiver"}</Button> : null}
          <Button type="button" variant="outline" onClick={() => setPreview(true)}><Eye /> Preview</Button>
        </div>
      </div>
    </form>
      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>What clients see</DialogTitle>
            <DialogDescription>Try it out. Nothing you enter here is saved.</DialogDescription>
          </DialogHeader>
          <CoachPage theme={theme} preview className="-mx-4 -mb-4 rounded-b-xl">
            <div className={cn(coachCard, "px-5 pb-6")}>
          <WaiverForm waiver={{ practice, logo_url: logo, theme, ...clean, rights: waiverRights(practice), party: waiverParty(practice), consent: waiverConsent(practice) }} />
            </div>
          </CoachPage>
        </DialogContent>
      </Dialog>
    </>
  )
}
