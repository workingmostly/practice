"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2, MoreHorizontal, Trash2, UserPlus, Users } from "lucide-react"
import { toast } from "sonner"
import { deleteStack, giveStack, saveStack } from "@/app/(app)/nutrition/supplements/actions"
import { PickDialog } from "@/components/content/pick-dialog"
import { EmptyState } from "@/components/empty-state"
import { PageBody, PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { Stack } from "@/lib/data/supplements"
import type { OwnSupplement, SupplementItem } from "@/lib/supplements"
import { SupplementsEditor } from "./supplements-editor"

/** Makes or changes a stack, and gives it to clients. */
export function StackEditor({ stack, start: first = [], own, clients }: { stack?: Stack; /** Already picked, for a new one. */ start?: SupplementItem[]; own: OwnSupplement[]; clients: { id: string; name: string }[] }) {
  const router = useRouter()
  const [name, setName] = useState(stack?.name ?? "")
  const [items, setItems] = useState(stack?.items ?? first)
  const [notes, setNotes] = useState(stack?.notes ?? "")
  const [saved, setSaved] = useState(() => JSON.stringify([stack?.name ?? "", stack?.items ?? first, stack?.notes ?? ""]))
  const [giving, setGiving] = useState(false)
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
        title={stack?.name ?? "New stack"}
        actions={stack ? (
          <>
            {/* Clients get what's on screen, so save any changes on the way. */}
            <Button size="sm" disabled={pending} onClick={() => run(async () => { if (!dirty || await save()) setGiving(true) })}><UserPlus /> Give to clients</Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="Options"><MoreHorizontal /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => {
                    if (!confirm("Delete this stack? Clients you've given it to keep their supplements.")) return
                    run(async () => {
                      const res = await deleteStack(stack.id)
                      if (res.error) toast.error(res.error)
                      else { toast.success("Stack deleted"); router.replace("/nutrition?tab=supplements") }
                    })
                  }}
                ><Trash2 /> Delete stack</DropdownMenuItem>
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
              toast.success(stack ? "Stack saved" : "Stack created")
              if (!stack) router.replace(`/nutrition/supplements/${id}`)
            })
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="stack-name">Name</Label>
            <Input id="stack-name" required maxLength={120} autoFocus={!stack} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} placeholder="Everyday basics" />
          </div>
          <SupplementsEditor items={items} onChange={setItems} own={own} />
          <div className="grid gap-1.5">
            <Label htmlFor="stack-notes">Notes for your clients (optional)</Label>
            <Textarea id="stack-notes" maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Where to buy them, what to look for…" />
          </div>
          <Button type="submit" disabled={pending || !items.length || (Boolean(stack) && !dirty)} className="justify-self-start">
            {pending ? <Loader2 className="animate-spin" /> : null} {stack ? "Save" : "Create stack"}
          </Button>
        </form>
      </PageBody>
      {giving && stack ? (
        <PickDialog
          title={`Give “${name}” to clients`} description="Each gets their own copy to adjust. Anything they already take stays as it is." search="Search clients" verb="Give to"
          options={clients} empty={<EmptyState icon={Users} title="No clients yet" size="compact" className="py-5" />}
          onPick={async (ids) => {
            const res = await giveStack(stack.id, ids)
            if (res.error) throw new Error(res.error)
            toast.success(`Given to ${ids.length} client${ids.length === 1 ? "" : "s"}`)
          }}
          onClose={() => setGiving(false)}
        />
      ) : null}
    </>
  )
}
