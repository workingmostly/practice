"use client"

import { useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Loader2, Plus, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { addClient, importClients } from "@/app/(app)/clients/actions"
import { askPlan, planToast } from "@/components/plan/plan-gate"
import { planCost, pounds, SEAT_PENCE, type Plan, type PlanGate } from "@/lib/plan"
import type { Tables } from "@/lib/supabase/types"
import { ClientForm, type Option } from "./client-form"
import type { Offers } from "@/lib/offers"

/** "Add client" opens from the button, or from ?new=1 (the command palette and Home use that). */
export function AddClient({ programs, plans, offers, plan, withImport = true }: { programs: Option[]; plans: Option[]; offers?: Offers; plan: Plan; withImport?: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [manual, setManual] = useState(false)
  // What they typed, kept while the paywall is open so going back finds it as it was.
  const [draft, setDraft] = useState<FormData | null>(null)
  const open = manual || params.get("new") === "1"

  const setOpen = (next: boolean) => {
    setManual(next)
    setDraft(null)
    if (!next && params.get("new")) {
      const p = new URLSearchParams(params)
      p.delete("new")
      router.replace(p.size ? `${pathname}?${p}` : pathname, { scroll: false })
    }
  }

  const added = (id?: string, monthly?: number | null) => {
    setManual(false)
    setDraft(null)
    planToast("Client added", monthly)
    router.push(`/clients?client=${id}`, { scroll: false })
  }

  const gated = (gate: PlanGate, form: FormData) => {
    setOpen(false)
    const reopen = () => { setDraft(form); setManual(true) }
    const send = async () => {
      const res = await addClient(null, form)
      if (res?.ok) added(res.id, res.monthly)
      else { toast.error(res?.error ?? "Couldn't add the client. Please try again."); reopen() }
    }
    askPlan({ gate, go: send, back: reopen, instead: { label: "Add as a lead, free", run: () => { form.set("status", "lead"); void send() } } })
  }

  const next = plan.active + 1
  const note = plan.live ? (planCost(next, plan.reserved, plan.free) > planCost(plan.active, plan.reserved, plan.free) ? `This adds a seat, ${pounds(SEAT_PENCE)} a month${plan.renewsOn ? " from your next bill" : ""}.` : plan.reserved ? "You have a seat for them." : undefined)
    : next > plan.free ? `Your ${plan.free} free seats are taken. Another is ${pounds(SEAT_PENCE)} a month, with Pro.` : undefined

  return (
    <>
      {withImport ? <ImportClients /> : null}
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus /> Add client
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Add a client</DialogTitle>
            <DialogDescription>Only the name is needed. You can fill in the rest later.</DialogDescription>
          </DialogHeader>
          <ClientForm
            action={addClient}
            programs={programs}
            plans={plans}
            offers={offers}
            submitLabel="Add client"
            note={note}
            {...(draft ? fromDraft(draft) : {})}
            onDone={added}
            onGate={gated}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}

/** A filled-in form, back as the values it starts with. */
function fromDraft(form: FormData) {
  const v = (k: string) => String(form.get(k) ?? "") || null
  const client: Partial<Tables<"clients">> = {
    name: v("name") ?? "", email: v("email"), phone: v("phone"), status: v("status") ?? "active", goals: form.getAll("goals").map(String).filter(Boolean),
    preferred_contact: v("preferred_contact"), contact_handle: v("contact_handle"), training_app: v("training_app"), nutrition_app: v("nutrition_app"),
    started_on: v("started_on"), notes: v("notes"),
  }
  const photo = form.get("photo")
  return { client, draft: { program: v("program_id") ?? "", plan: v("nutrition_plan_id") ?? "", photo: photo instanceof File ? photo : undefined } }
}

function ImportClients() {
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const onFile = (file: File | undefined) => {
    if (!file) return
    setError(null)
    start(async () => send(await file.text()))
  }

  const send = async (text: string, opts?: { confirmed?: boolean; asLeads?: boolean }) => {
    const res = await importClients(text, opts)
    if (res.gate) {
      setOpen(false)
      askPlan({
        gate: res.gate,
        go: () => void send(text, { confirmed: true }),
        instead: { label: "Import as leads, free", run: () => void send(text, { asLeads: true }) },
      })
    } else if (res.error) {
      setError(res.error)
      setOpen(true)
    } else {
      planToast(`Imported ${res.added} client${res.added === 1 ? "" : "s"}${res.skipped ? `, skipped ${res.skipped}` : ""}`, res.monthly)
      setOpen(false)
    }
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Upload /> <span className="hidden sm:inline">Import</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Import clients from a CSV</DialogTitle>
            <DialogDescription>
              Export a spreadsheet as CSV with a header row. Practice reads the name (or first and last name), email, phone, goals (separated by semicolons), status and notes columns.
            </DialogDescription>
          </DialogHeader>
          <label className="grid cursor-pointer place-items-center gap-2 rounded-xl border border-dashed border-input px-6 py-10 text-center text-sm hover:bg-muted/50">
            {pending ? <Loader2 className="size-5 animate-spin text-muted-foreground" /> : <Upload className="size-5 text-muted-foreground" />}
            <span>{pending ? "Importing…" : "Choose a .csv file"}</span>
            <input type="file" accept=".csv,text/csv" className="sr-only" disabled={pending} onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </DialogContent>
      </Dialog>
    </>
  )
}
