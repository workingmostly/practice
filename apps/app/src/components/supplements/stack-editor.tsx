"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2, MoreHorizontal, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { deleteStack, saveStack } from "@/app/(app)/nutrition/supplements/actions"
import { PageBody, PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { Stack } from "@/lib/data/supplements"
import type { OwnSupplement, SupplementItem } from "@/lib/supplements"
import { SupplementsEditor } from "./supplements-editor"

const BLANK = { name: "", items: [] }

/** Makes or changes a supplement set. */
export function StackEditor({ stack, start: first = BLANK, own, uses }: { stack?: Stack; /** What a new one starts with. */ start?: { name: string; items: SupplementItem[] }; own: OwnSupplement[]; uses: Record<string, number> }) {
  const router = useRouter()
  const [name, setName] = useState(stack?.name ?? first.name)
  const [items, setItems] = useState(stack?.items ?? first.items)
  const [notes, setNotes] = useState(stack?.notes ?? "")
  const [saved, setSaved] = useState(() => JSON.stringify([stack?.name ?? first.name, stack?.items ?? first.items, stack?.notes ?? ""]))
  const [pending, run] = useTransition()
  const now = JSON.stringify([name, items, notes])
  const dirty = now !== saved

  const save = async () => {
    const res = await saveStack(stack?.id ?? null, { name, items, notes })
    if (!res.id) { toast.error(res.error); return false }
    setSaved(now)
    return res.id
  }

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Nutrition", href: "/nutrition" }, { label: "Supplements", href: "/nutrition?tab=supplements" }]}
        title={stack?.name ?? "New set"}
        actions={stack ? (
          <>
            {/* The plan starts with what's on screen, so save any changes on the way. */}
            <Button size="sm" variant="outline" disabled={pending} onClick={() => run(async () => { if (!dirty || await save()) router.push(`/nutrition/new?set=${stack.id}`) })}><Plus /> New plan with this</Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button size="icon-sm" variant="outline" aria-label="Options"><MoreHorizontal /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => {
                    if (!confirm("Delete this set? Plans and clients that have it keep their supplements.")) return
                    run(async () => {
                      const res = await deleteStack(stack.id)
                      if (res.error) toast.error(res.error)
                      else { toast.success("Set deleted"); router.replace("/nutrition?tab=supplements") }
                    })
                  }}
                ><Trash2 /> Delete set</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        ) : null}
      />
      <PageBody>
        <form
          className="grid max-w-2xl gap-5"
          onSubmit={(e) => {
            e.preventDefault()
            run(async () => {
              const id = await save()
              if (!id) return
              toast.success(stack ? "Set saved" : "Saved to your sets")
              // Back to where it now sits, ready to use.
              if (!stack) {
                router.replace("/nutrition?tab=supplements")
                // This page is kept in case they come back, so leave it as they'd expect to find it.
                setName(first.name); setItems(first.items); setNotes("")
              }
            })
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="stack-name">Name</Label>
            <Input id="stack-name" required maxLength={120} autoFocus={!stack} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} placeholder="Everyday basics" />
          </div>
          <SupplementsEditor items={items} onChange={setItems} own={own} uses={uses} />
          <div className="grid gap-1.5">
            <Label htmlFor="stack-notes">Notes for your clients (optional)</Label>
            <Textarea id="stack-notes" maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Where to buy them, what to look for…" />
          </div>
          <Button type="submit" disabled={pending || !items.length || (Boolean(stack) && !dirty)} className="justify-self-start">
            {pending ? <Loader2 className="animate-spin" /> : null} {stack ? "Save" : "Create set"}
          </Button>
        </form>
      </PageBody>
    </>
  )
}
