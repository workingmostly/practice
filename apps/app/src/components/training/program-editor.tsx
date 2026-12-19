"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import { Copy, Loader2, MoreHorizontal, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { AssignClients } from "@/components/programs/assign-clients"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import {
  archiveProgram, assignProgramTo, deleteProgram, duplicateProgram, saveProgram, unassignProgram,
} from "@/app/(app)/training/actions"
import { SPLITS } from "@/lib/clients"
import { customExercise, toSavePayload } from "@/lib/exercises/convert"
import { EXERCISES } from "@/lib/exercises/library"
import type { Exercise, PlanDay } from "@/lib/exercises/types"
import type { Tables } from "@/lib/supabase/types"
import { TrainingBuilder } from "./training-builder"

/** A training plan's page: its details, the builder, and who's on it. Saves everything in one go. */
export function ProgramEditor({
  program, days: initialDays, customs: initialCustoms, onProgram, clients,
}: {
  program: Tables<"programs">
  days: PlanDay[]
  customs: Exercise[]
  onProgram: { id: string; name: string; avatar_url: string | null; since: string }[]
  clients: { id: string; name: string }[]
}) {
  const [meta, setMeta] = useState({
    name: program.name,
    description: program.description ?? "",
    split: program.split,
    weeks: program.weeks?.toString() ?? "",
    is_template: program.is_template,
  })
  const [days, setDays] = useState<PlanDay[]>(initialDays.length ? initialDays : [{ key: "d0", name: "Day 1", exercises: [] }])
  const [customs, setCustoms] = useState<Exercise[]>(initialCustoms)
  const [dirty, setDirty] = useState(false)
  const [saving, startSave] = useTransition()
  const [busy, startBusy] = useTransition()
  const library = useMemo(() => [...EXERCISES, ...customs], [customs])

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const editMeta = (patch: Partial<typeof meta>) => { setMeta((m) => ({ ...m, ...patch })); setDirty(true) }

  const save = () => startSave(async () => {
    const weeks = meta.weeks.trim() ? Number.parseInt(meta.weeks, 10) : null
    const res = await saveProgram(program.id, {
      name: meta.name,
      description: meta.description.trim() || null,
      split: meta.split as never,
      weeks: Number.isNaN(weeks) ? null : weeks,
      is_template: meta.is_template,
    }, toSavePayload(days, new Map(library.map((e) => [e.id, e]))))
    if (res.error) toast.error(res.error)
    else { setDirty(false); toast.success("Plan saved") }
  })

  // ⌘S / Ctrl+S saves, as coaches will expect from any editor.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (dirty && !saving) save() }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  return (
    <>
      {/* Details and saving */}
      <div className="z-10 -mx-4 sm:sticky sm:top-14 -mt-5 mb-6 border-b border-hairline bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:-mt-6 sm:px-6">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <div className="grid min-w-48 flex-1 gap-1">
            <Label htmlFor="p-name" className="text-xs text-muted-foreground">Name</Label>
            <Input id="p-name" value={meta.name} onChange={(e) => editMeta({ name: e.target.value })} maxLength={120} className="h-9" />
          </div>
          <div className="grid w-40 gap-1">
            <Label htmlFor="p-split" className="text-xs text-muted-foreground">Split</Label>
            <NativeSelect id="p-split" value={meta.split} onChange={(e) => editMeta({ split: e.target.value })}>
              {SPLITS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </NativeSelect>
          </div>
          <div className="grid w-20 gap-1">
            <Label htmlFor="p-weeks" className="text-xs text-muted-foreground">Weeks</Label>
            <Input id="p-weeks" inputMode="numeric" value={meta.weeks} onChange={(e) => editMeta({ weeks: e.target.value.replace(/\D/g, "").slice(0, 2) })} placeholder="–" className="h-9" />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-sm text-muted-foreground sm:inline">{saving ? "Saving…" : dirty ? "Unsaved changes" : "Saved"}</span>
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
                  onSelect={() => { if (confirm("Delete this plan? Clients on it will no longer have a training plan.")) startBusy(() => deleteProgram(program.id)) }}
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
            placeholder="Add a description: what this plan is for and how to progress it"
            className="field-sizing-content max-h-32 min-w-64 flex-1 resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <Checkbox checked={meta.is_template} onCheckedChange={(v) => editMeta({ is_template: v === true })} />
            Template for new plans
          </label>
        </div>
      </div>

      <TrainingBuilder
        library={library}
        days={days}
        onDaysChange={(d) => { setDays(d); setDirty(true) }}
        onCreateCustom={(name) => {
          const ex = customExercise(name)
          setCustoms((c) => (c.some((x) => x.id === ex.id) ? c : [...c, ex]))
          return ex
        }}
        aside={
          <AssignClients
            noun="training plan"
            assigned={onProgram}
            clients={clients}
            onAssign={(ids) => assignProgramTo(program.id, ids)}
            onRemove={(id) => unassignProgram(program.id, id)}
          />
        }
      />
    </>
  )
}
