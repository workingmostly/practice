"use client"

import { useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Loader2, Plus, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { addClient, importClients } from "@/app/(app)/clients/actions"
import { ClientForm, type Option } from "./client-form"
import type { Offers } from "@/lib/offers"

/** "Add client" opens from the button, or from ?new=1 (the command palette and Home use that). */
export function AddClient({ programs, plans, offers, withImport = true }: { programs: Option[]; plans: Option[]; offers?: Offers; withImport?: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [manual, setManual] = useState(false)
  const open = manual || params.get("new") === "1"

  const setOpen = (next: boolean) => {
    setManual(next)
    if (!next && params.get("new")) {
      const p = new URLSearchParams(params)
      p.delete("new")
      router.replace(p.size ? `${pathname}?${p}` : pathname, { scroll: false })
    }
  }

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
            onDone={(id) => {
              setManual(false)
              toast.success("Client added")
              router.push(`/clients?client=${id}`, { scroll: false })
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  )
}

function ImportClients() {
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const onFile = (file: File | undefined) => {
    if (!file) return
    setError(null)
    start(async () => {
      const text = await file.text()
      const res = await importClients(text)
      if (res.error) setError(res.error)
      else {
        toast.success(`Imported ${res.added} client${res.added === 1 ? "" : "s"}${res.skipped ? `, skipped ${res.skipped}` : ""}`)
        setOpen(false)
      }
    })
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
