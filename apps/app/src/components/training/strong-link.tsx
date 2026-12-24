"use client"

import { useState } from "react"
import { Check, ExternalLink, Link2, MoreHorizontal, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { summariseSets } from "@/lib/exercises/plan"
import type { Exercise, PlanDay } from "@/lib/exercises/types"
import { currentStrongLink, dayPrint, strongLink } from "@/lib/strong"

/** Under a day in the builder: getting it into clients' Strong apps with one tap. */
export function StrongLink({ day, name, byId, onChange }: { day: PlanDay; name: string; byId: Map<string, Exercise>; onChange: (strong: PlanDay["strong"]) => void }) {
  const [open, setOpen] = useState(false)
  if (!day.exercises.length) return null
  const { strong } = day
  const stale = strong && !currentStrongLink(day)
  const matches = (url: string) => onChange({ url, print: dayPrint(day) })

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-hairline px-3.5 py-3 text-sm">
      <img src="/icons/strong.png" alt="" className="size-8 rounded-lg" />
      <div className="min-w-48 flex-1">
        <p className="font-medium">{!strong ? "Send this day to Strong" : stale ? "Out of date in Strong" : "Ready in Strong"}</p>
        <p className="text-xs text-pretty text-muted-foreground">
          {!strong ? "Clients can add it to their app with one tap." : stale ? "This day has changed, so clients don’t see the old link. Update it in Strong and add its new one." : "Clients see an Add to Strong button on their plan link."}
        </p>
      </div>
      {stale ? <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Add new link</Button> : null}
      {strong ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="Strong link options"><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild><a href={strong.url} target="_blank" rel="noreferrer"><ExternalLink /> Try the link</a></DropdownMenuItem>
            {stale ? <DropdownMenuItem onSelect={() => matches(strong.url)}><Check /> The old link still matches</DropdownMenuItem>
              : <DropdownMenuItem onSelect={() => setOpen(true)}><Link2 /> Change the link</DropdownMenuItem>}
            <DropdownMenuItem variant="destructive" onSelect={() => onChange(null)}><Trash2 /> Remove the link</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Add link</Button>}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Send {name} to Strong</DialogTitle>
            <DialogDescription>You do this once, and it works for every client on the plan.</DialogDescription>
          </DialogHeader>
          <Steps day={day} name={name} byId={byId} onAdd={(url) => { matches(url); setOpen(false); toast.success("Strong link added", { description: "Save the plan to give it to your clients." }) }} />
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Steps({ day, name, byId, onAdd }: { day: PlanDay; name: string; byId: Map<string, Exercise>; onAdd: (url: string) => void }) {
  const [text, setText] = useState("")
  const [error, setError] = useState(false)
  return (
    <div className="grid gap-5 text-sm">
      <Step n={1} title={day.strong ? `In Strong, update your ${name} template` : `In Strong, make a template called ${name}`}>
        <ol className="mt-2 max-h-56 divide-y divide-hairline overflow-y-auto rounded-lg border border-hairline">
          {day.exercises.map((pe) => {
            const ex = byId.get(pe.exerciseId)
            return ex ? (
              <li key={pe.key} className="px-3 py-2">
                <p className="font-medium">{ex.apps.strong ?? ex.name}</p>
                <p className="text-xs text-muted-foreground">{summariseSets(pe.sets, ex.measure)}{ex.apps.strong ? "" : " · add it as your own exercise if Strong doesn’t have it"}</p>
              </li>
            ) : null
          })}
        </ol>
      </Step>
      <Step n={2} title="Share the template, and copy its link" />
      <Step n={3} title="Paste the link here">
        <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); const url = strongLink(text); if (url) onAdd(url); else setError(true) }}>
          <Input value={text} onChange={(e) => { setText(e.target.value); setError(false) }} aria-label="Strong link" aria-invalid={error} placeholder="Strong link" autoComplete="off" />
          <Button type="submit" disabled={!text.trim()}>Add</Button>
        </form>
        {error ? <p role="alert" className="mt-1.5 text-destructive">That isn’t a Strong link. Share the template from Strong, then choose Copy.</p> : null}
      </Step>
    </div>
  )
}

function Step({ n, title, children }: { n: number; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold tabular-nums">{n}</span>
      <div className="min-w-0 flex-1"><p className="pt-0.5 font-medium">{title}</p>{children}</div>
    </div>
  )
}
