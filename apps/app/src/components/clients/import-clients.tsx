"use client"

import { useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, Loader2, Upload } from "lucide-react"
import { toast } from "sonner"
import { importClients } from "@/app/(app)/clients/actions"
import { askPlan, planToast } from "@/components/plan/plan-gate"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { openSeats, type Plan } from "@/lib/plan"
import type { FoundClient } from "@/lib/switching/read-clients"
import { sourceOf, type Source } from "@/lib/switching/sources"
import { clientsOf, GetList, ReviewList, SourceIcon, SourcePicker, withinSeats } from "./import-parts"

const FAILED = "Couldn't import those. Please try again."

/** Bringing clients over from somewhere else. Opens from the button, or from ?import=1 (the help centre links there). */
export function ImportClients({ plan }: { plan: Plan }) {
  const router = useRouter(), pathname = usePathname(), params = useSearchParams()
  const [manual, setManual] = useState(false)
  const [source, setSource] = useState<Source | null>(null)
  const [list, setList] = useState<FoundClient[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const wanted = params.get("import")
  const open = manual || Boolean(wanted)
  const from = source ?? sourceOf(wanted)

  const close = () => {
    setManual(false)
    if (wanted) {
      const p = new URLSearchParams(params)
      p.delete("import")
      router.replace(p.size ? `${pathname}?${p}` : pathname, { scroll: false })
    }
  }
  const reset = () => { setSource(null); setList(null); setError(null) }
  const setOpen = (next: boolean) => { if (next) { reset(); setManual(true) } else close() }

  const send = (clients: FoundClient[], confirmed = false) => start(async () => {
    setError(null)
    const res = await importClients(clients, confirmed).catch(() => ({ added: 0, already: 0, error: FAILED, gate: undefined, monthly: null }))
    if (res.gate) {
      close()
      const back = () => setManual(true)
      askPlan({
        gate: res.gate, back, go: () => send(clients, true),
        instead: { label: "Bring the rest in paused, free", run: () => send(withinSeats(clients, openSeats(plan))) },
      })
    } else if (res.error) {
      setError(res.error)
      setManual(true)
    } else {
      close()
      const left = res.already ? `${clientsOf(res.already)} already here` : ""
      if (!res.added) toast(`Nothing to add. ${left}.`)
      else planToast(`${clientsOf(res.added)} added${left ? `, ${left}` : ""}`, res.monthly)
    }
  })

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Upload /> <span className="hidden sm:inline">Import</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          {list ? (
            <>
              <DialogHeader>
                <DialogTitle>{clientsOf(list.length)} found</DialogTitle>
                <DialogDescription>Check them over. We won’t message anyone.</DialogDescription>
              </DialogHeader>
              <ReviewList clients={list} onChange={(c) => (c.length ? setList(c) : setList(null))} open={openSeats(plan)} />
              {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
              <DialogFooter>
                <Button variant="ghost" disabled={pending} onClick={() => setList(null)}><ArrowLeft /> Back</Button>
                <Button disabled={pending} onClick={() => send(list)}>{pending ? <Loader2 className="animate-spin" /> : null}Add {clientsOf(list.length)}</Button>
              </DialogFooter>
            </>
          ) : from ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2.5"><SourceIcon source={from} className="size-7" /> {from.key === "other" ? "Bring your clients over" : `From ${from.name}`}</DialogTitle>
                <DialogDescription className="sr-only">How to get your clients out, and where to put them.</DialogDescription>
              </DialogHeader>
              <GetList key={from.key} source={from} onFound={(f) => setList(withinSeats(f.clients, openSeats(plan)))} />
              <DialogFooter className="sm:justify-start">
                <Button variant="ghost" onClick={() => { setSource(null); if (wanted) router.replace(`${pathname}?import=1`, { scroll: false }) }}><ArrowLeft /> Back</Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Bring your clients over</DialogTitle>
                <DialogDescription>Where are they now?</DialogDescription>
              </DialogHeader>
              <SourcePicker onPick={setSource} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
