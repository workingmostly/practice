"use client"

import { useLayoutEffect, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { saveClientSupplements } from "@/app/(app)/nutrition/supplements/actions"
import { PageBody, PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { SupplementTemplate } from "@/lib/data/supplements"
import { addNotes, sameItems, type OwnSupplement, type SupplementItem } from "@/lib/supplements"
import { SupplementsEditor } from "./supplements-editor"

/** What one client takes: the supplements, doses and notes. */
export function ClientSupplementsEditor({ client, options, back }: {
  client: { id: string; name: string; items: SupplementItem[]; notes: string | null; plan: { name: string; items: SupplementItem[] } | null }
  options: { templates: SupplementTemplate[]; own: OwnSupplement[]; uses: Record<string, number> }; back: string
}) {
  const router = useRouter()
  const [items, setItems] = useState(client.items)
  const [notes, setNotes] = useState(client.notes ?? "")
  // Its boxes keep what's typed in them, so they start again when the whole list is swapped.
  const [version, setVersion] = useState(0)
  const [pending, start] = useTransition()
  const first = client.name.split(" ")[0]
  const dirty = JSON.stringify([items, notes]) !== JSON.stringify([client.items, client.notes ?? ""])

  // The page is kept after leaving it. Changes that weren't saved shouldn't be there on coming back, looking as if they were.
  useLayoutEffect(() => () => { setItems(client.items); setNotes(client.notes ?? "") }, [client.items, client.notes])

  return (
    <>
      <PageHeader crumbs={[{ label: "Clients", href: "/clients" }, { label: client.name, href: back }]} title="Supplements" />
      <PageBody>
        <form
          className="grid max-w-2xl gap-5"
          onSubmit={(e) => {
            e.preventDefault()
            start(async () => {
              const res = await saveClientSupplements(client.id, { items, notes })
              if (res.error) toast.error(res.error)
              else { toast.success("Supplements saved"); router.replace(back) }
            })
          }}
        >
          {client.plan ? (
            sameItems(items, client.plan.items)
              ? <p className="text-sm text-muted-foreground">These come from “{client.plan.name}”. If you change anything here, it’s only for {first}, and later changes to the plan’s supplements won’t reach them.</p>
              : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2.5 text-sm">
                  <span className="min-w-0 flex-1 basis-56">Changed for {first}, so it’s different from “{client.plan.name}”.</span>
                  <Button type="button" size="sm" variant="outline" onClick={() => { setItems(client.plan!.items); setVersion((v) => v + 1) }}>Use the plan’s</Button>
                </div>
              )
          ) : <p className="text-sm text-muted-foreground">{first} sees these on their nutrition link.</p>}
          <SupplementsEditor
            key={version}
            items={items} onChange={setItems} own={options.own} uses={options.uses} templates={options.templates}
            onTemplates={(used) => setNotes((n) => used.reduce((all, s) => addNotes(all || null, s.notes) ?? "", n))}
          />
          {items.length ? (
            <div className="grid gap-1.5">
              <Label htmlFor="supplement-notes">Notes for {first} (optional)</Label>
              <Textarea id="supplement-notes" maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Where to buy them, what to look for…" />
            </div>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" disabled={pending || !dirty}>{pending ? <Loader2 className="animate-spin" /> : null} Save</Button>
            <Button variant="ghost" asChild><Link href={back}>Cancel</Link></Button>
          </div>
        </form>
      </PageBody>
    </>
  )
}
