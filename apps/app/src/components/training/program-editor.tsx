"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import { Copy, Link2, Loader2, MoreHorizontal, Play, Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ContactIcon } from "@/components/clients/contact-icon"
import { copyLink } from "@/components/clients/send-link"
import { AssignClients } from "@/components/programs/assign-clients"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  archiveProgram, assignProgramTo, deleteProgram, duplicateProgram, saveProgram, unassignProgram,
} from "@/app/(app)/training/actions"
import { customExercise, toSavePayload } from "@/lib/exercises/convert"
import { EXERCISES } from "@/lib/exercises/library"
import type { Exercise, PlanDay } from "@/lib/exercises/types"
import { messageHref, type ContactDetails } from "@/lib/clients"
import { planMessage } from "@/lib/messages"
import type { Tables } from "@/lib/supabase/types"
import { MoreToCoach } from "@/components/more-to-coach"
import { coachesTraining, type Offers } from "@/lib/offers"
import { TrainingBuilder } from "./training-builder"

/** A training plan's page: its details, the builder, and who's on it. Saves everything in one go. */
export function ProgramEditor({
  program, days: initialDays, customs: initialCustoms, onProgram, clients, offers, strong = false,
}: {
  program: Tables<"programs">
  days: PlanDay[]
  customs: Exercise[]
  onProgram: ({ id: string; name: string; avatar_url: string | null; since: string; link: string } & ContactDetails)[]
  clients: { id: string; name: string }[]
  /** What the practice coaches: a day can be either kind, or only the one they do. */
  offers: Offers
  strong?: boolean
}) {
  const [meta, setMeta] = useState({
    name: program.name,
    description: program.description ?? "",
    weeks: program.weeks?.toString() ?? "",
    is_template: program.is_template,
  })
  const [days, setDays] = useState<PlanDay[]>(initialDays.length ? initialDays : [{ key: "d0", name: "Day 1", exercises: [] }])
  // Whatever's already in the plan stays editable, even if they've stopped coaching it.
  const [kinds] = useState(() => ({
    strength: offers.includes("strength") || !coachesTraining(offers) || initialDays.some((d) => !d.session && d.exercises.length),
    conditioning: offers.includes("conditioning") || initialDays.some((d) => d.session),
  }))
  const [customs, setCustoms] = useState<Exercise[]>(initialCustoms)
  const [dirty, setDirty] = useState(false)
  const [saving, startSave] = useTransition()
  const [busy, startBusy] = useTransition()
  const library = useMemo(() => [...EXERCISES, ...customs], [customs])
  const router = useRouter()
  const on = useMemo(() => new Map(onProgram.map((p) => [p.id, p])), [onProgram])

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const editMeta = (patch: Partial<typeof meta>) => { setMeta((m) => ({ ...m, ...patch })); setDirty(true) }

  // Play runs the saved program, so unsaved changes are saved on the way.
  const play = (query = "") => startSave(async () => {
    if (dirty) {
      const ok = await persist()
      if (!ok) return
    }
    router.push(`/training/${program.id}/play${query}`)
  })

  const save = () => startSave(async () => { await persist() })

  const persist = async () => {
    const weeks = meta.weeks.trim() ? Number.parseInt(meta.weeks, 10) : null
    const res = await saveProgram(program.id, {
      name: meta.name,
      description: meta.description.trim() || null,
      weeks: Number.isNaN(weeks) ? null : weeks,
      is_template: meta.is_template,
    }, toSavePayload(days, new Map(library.map((e) => [e.id, e]))))
    if (res.error) { toast.error(res.error); return false }
    setDirty(false)
    toast.success("Plan saved")
    return true
  }

  // ⌘S / Ctrl+S saves, as coaches will expect from any editor.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (dirty && !saving) save() }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const onIt = (
    <AssignClients
      noun="training plan"
      assigned={onProgram}
      actions={(p) => (
        <>
          <Button size="icon-xs" variant="ghost" aria-label={`Play with ${p.name}`} title={`Play with ${p.name}`} onClick={() => play(`?client=${p.id}`)}>
            <Play />
          </Button>
          <PlanLink client={on.get(p.id)} />
        </>
      )}
      clients={clients}
      onAssign={(ids) => assignProgramTo(program.id, ids)}
      onRemove={(id) => unassignProgram(program.id, id)}
    />
  )

  return (
    <>
      {/* Details and saving */}
      <div className="z-10 -mx-4 sm:sticky sm:top-14 -mt-5 mb-6 border-b border-hairline bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:-mt-6 sm:px-6">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <div className="grid min-w-48 flex-1 gap-1">
            <Label htmlFor="p-name" className="text-xs text-muted-foreground">Name</Label>
            <Input id="p-name" value={meta.name} onChange={(e) => editMeta({ name: e.target.value })} maxLength={120} className="h-9" />
          </div>
          <div className="grid w-20 gap-1">
            <Label htmlFor="p-weeks" className="text-xs text-muted-foreground">Weeks</Label>
            <Input id="p-weeks" inputMode="numeric" value={meta.weeks} onChange={(e) => editMeta({ weeks: e.target.value.replace(/\D/g, "").slice(0, 2) })} placeholder="–" className="h-9" />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-sm text-muted-foreground sm:inline">{saving ? "Saving…" : dirty ? "Unsaved changes" : "Saved"}</span>
            <Button variant="outline" onClick={() => play()} disabled={saving}>
              <Play /> Play
            </Button>
            <Button onClick={save} disabled={!dirty || saving}>
              {saving ? <Loader2 className="animate-spin" /> : null} Save
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="outline" aria-label="More" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => startBusy(() => duplicateProgram(program.id))}><Copy /> Duplicate</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => startBusy(() => duplicateProgram(program.id, true))}><Copy /> Save a copy as template</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => startBusy(async () => { await archiveProgram(program.id, !program.archived_at); toast.success(program.archived_at ? "Restored" : "Archived") })}>
                  {program.archived_at ? "Restore" : "Archive"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => { if (confirm("Delete this plan? Clients on it will no longer have one.")) startBusy(() => deleteProgram(program.id)) }}
                >
                  <Trash2 /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          <textarea
            value={meta.description}
            onChange={(e) => editMeta({ description: e.target.value })}
            rows={1}
            maxLength={2000}
            aria-label="Description"
            placeholder="Add a description: who this plan is for and how to progress it"
            className="field-sizing-content max-h-32 min-w-64 flex-1 resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <Checkbox checked={meta.is_template} onCheckedChange={(v) => editMeta({ is_template: v === true })} />
            Save as a template to reuse
          </label>
        </div>
      </div>

      <TrainingBuilder
        library={library}
        days={days}
        strong={strong}
        onDaysChange={(d) => { setDays(d); setDirty(true) }}
        onCreateCustom={(name) => {
          const ex = customExercise(name)
          setCustoms((c) => (c.some((x) => x.id === ex.id) ? c : [...c, ex]))
          return ex
        }}
        aside={onIt}
        kinds={kinds}
        after={<MoreToCoach offers={offers} area="training" />}
      />
    </>
  )
}

/** Beside each client on the plan: sends them their link, ready written, or copies it where that isn't possible. */
function PlanLink({ client }: { client?: { name: string; link: string } & ContactDetails }) {
  if (!client) return null
  const first = client.name.split(" ")[0]
  const message = messageHref(client, "Your training plan", planMessage(first, client.link))
  if (!message) return <Button size="icon-xs" variant="ghost" aria-label={`Copy ${client.name}'s plan link`} title="Copy their plan link" onClick={() => copyLink(first, "plan", client.link)}><Link2 /></Button>
  const label = `Send ${first} their plan ${message.method === "whatsapp" ? "on" : "by"} ${message.label}`
  return (
    <Button size="icon-xs" variant="ghost" asChild>
      <a href={message.href} target={message.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" aria-label={label} title={label}><ContactIcon method={message.method} /></a>
    </Button>
  )
}
