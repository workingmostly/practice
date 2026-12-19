"use client"

import { useEffect, useState, useTransition } from "react"
import { ArrowDown, ArrowUp, Copy, GripVertical, Loader2, MoreHorizontal, Plus, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import {
  archiveProgram, assignProgramTo, deleteProgram, duplicateProgram, saveProgram, unassignProgram, type DayInput,
} from "@/app/(app)/training/actions"
import { SPLITS } from "@/lib/clients"
import type { Tables } from "@/lib/supabase/types"
import { AssignClients } from "./assign-clients"

type Exercise = DayInput["exercises"][number]
const emptyExercise = (): Exercise => ({ name: "", sets: "", reps: "", load: "", rest: "", notes: "" })

export function ProgramBuilder({
  program, days: initialDays, onProgram, clients,
}: {
  program: Tables<"programs">
  days: DayInput[]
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
  const [days, setDays] = useState<DayInput[]>(initialDays.length ? initialDays : [{ name: "Day 1", exercises: [] }])
  const [dirty, setDirty] = useState(false)
  const [saving, startSave] = useTransition()
  const [busy, startBusy] = useTransition()

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const edit = (fn: (d: DayInput[]) => DayInput[]) => { setDays((d) => fn(structuredClone(d))); setDirty(true) }
  const editMeta = (patch: Partial<typeof meta>) => { setMeta((m) => ({ ...m, ...patch })); setDirty(true) }

  const save = () => startSave(async () => {
    const weeks = meta.weeks.trim() ? Number.parseInt(meta.weeks, 10) : null
    const res = await saveProgram(program.id, {
      name: meta.name,
      description: meta.description.trim() || null,
      split: meta.split as never,
      weeks: Number.isNaN(weeks) ? null : weeks,
      is_template: meta.is_template,
    }, days)
    if (res.error) toast.error(res.error)
    else { setDirty(false); toast.success("Plan saved") }
  })

  const move = <T,>(list: T[], from: number, to: number) => {
    if (to < 0 || to >= list.length) return list
    const [x] = list.splice(from, 1)
    list.splice(to, 0, x)
    return list
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        {/* Details */}
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px_110px]">
          <div className="grid gap-1.5">
            <Label htmlFor="p-name">Name</Label>
            <Input id="p-name" value={meta.name} onChange={(e) => editMeta({ name: e.target.value })} maxLength={120} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="p-split">Split</Label>
            <NativeSelect id="p-split" value={meta.split} onChange={(e) => editMeta({ split: e.target.value })}>
              {SPLITS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="p-weeks">Weeks</Label>
            <Input id="p-weeks" inputMode="numeric" value={meta.weeks} onChange={(e) => editMeta({ weeks: e.target.value.replace(/\D/g, "").slice(0, 2) })} placeholder="–" />
          </div>
        </div>
        <div className="mt-4 grid gap-1.5">
          <Label htmlFor="p-desc">Description</Label>
          <Textarea id="p-desc" value={meta.description} onChange={(e) => editMeta({ description: e.target.value })} placeholder="What this plan is for, how to progress it…" className="min-h-16" />
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <Checkbox checked={meta.is_template} onCheckedChange={(v) => editMeta({ is_template: v === true })} />
          Use as a template for new plans
        </label>

        {/* Days */}
        <div className="mt-8 grid gap-5">
          {days.map((day, di) => (
            <section key={di} className="rounded-xl border border-hairline">
              <div className="flex items-center gap-2 border-b border-hairline px-3 py-2">
                <span className="w-12 shrink-0 text-xs font-medium text-muted-foreground">Day {di + 1}</span>
                <Input
                  value={day.name}
                  onChange={(e) => edit((d) => { d[di].name = e.target.value; return d })}
                  className="h-8 border-transparent bg-transparent px-1.5 font-medium shadow-none focus-visible:border-input"
                  aria-label={`Day ${di + 1} name`}
                />
                <Button size="icon-sm" variant="ghost" aria-label="Move day up" disabled={di === 0} onClick={() => edit((d) => move(d, di, di - 1))}><ArrowUp /></Button>
                <Button size="icon-sm" variant="ghost" aria-label="Move day down" disabled={di === days.length - 1} onClick={() => edit((d) => move(d, di, di + 1))}><ArrowDown /></Button>
                <Button size="icon-sm" variant="ghost" aria-label="Duplicate day" onClick={() => edit((d) => { d.splice(di + 1, 0, { ...structuredClone(d[di]), name: `${d[di].name} (copy)` }); return d })}><Copy /></Button>
                <Button size="icon-sm" variant="ghost" aria-label="Delete day" onClick={() => edit((d) => d.filter((_, i) => i !== di))}><Trash2 /></Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground">
                      <th className="w-8" />
                      <th className="px-1.5 py-2 font-medium">Exercise</th>
                      <th className="w-16 px-1.5 font-medium">Sets</th>
                      <th className="w-24 px-1.5 font-medium">Reps</th>
                      <th className="w-24 px-1.5 font-medium">Load</th>
                      <th className="w-20 px-1.5 font-medium">Rest</th>
                      <th className="px-1.5 font-medium">Notes</th>
                      <th className="w-16" />
                    </tr>
                  </thead>
                  <tbody>
                    {day.exercises.map((ex, ei) => (
                      <tr key={ei} className="border-t border-hairline">
                        <td className="pl-2 text-muted-foreground"><GripVertical className="size-3.5" /></td>
                        {(["name", "sets", "reps", "load", "rest", "notes"] as const).map((f) => (
                          <td key={f} className="px-1 py-1">
                            <Input
                              value={ex[f]}
                              onChange={(e) => edit((d) => { d[di].exercises[ei][f] = f === "sets" ? e.target.value.replace(/\D/g, "").slice(0, 2) : e.target.value; return d })}
                              placeholder={{ name: "Exercise", sets: "3", reps: "8-10", load: "RPE 8", rest: "90s", notes: "" }[f]}
                              inputMode={f === "sets" ? "numeric" : undefined}
                              className="h-8 border-transparent bg-transparent px-1.5 shadow-none hover:border-input focus-visible:border-input"
                              aria-label={f}
                            />
                          </td>
                        ))}
                        <td className="pr-2 whitespace-nowrap">
                          <Button size="icon-xs" variant="ghost" aria-label="Move up" disabled={ei === 0} onClick={() => edit((d) => { move(d[di].exercises, ei, ei - 1); return d })}><ArrowUp /></Button>
                          <Button size="icon-xs" variant="ghost" aria-label="Remove exercise" onClick={() => edit((d) => { d[di].exercises.splice(ei, 1); return d })}><X /></Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-hairline px-2 py-1.5">
                <Button size="sm" variant="ghost" onClick={() => edit((d) => { d[di].exercises.push(emptyExercise()); return d })}>
                  <Plus /> Add exercise
                </Button>
              </div>
            </section>
          ))}
          <Button
            variant="outline"
            className="justify-self-start"
            disabled={days.length >= 14}
            onClick={() => edit((d) => [...d, { name: `Day ${d.length + 1}`, exercises: [emptyExercise()] }])}
          >
            <Plus /> Add day
          </Button>
        </div>
      </div>

      {/* Side */}
      <aside className="grid content-start gap-6">
        <div className="sticky top-16 z-10 flex items-center gap-2 rounded-xl border border-hairline bg-background p-3 shadow-card">
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">{saving ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved"}</div>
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
        <AssignClients
          noun="training plan"
          assigned={onProgram}
          clients={clients}
          onAssign={(ids) => assignProgramTo(program.id, ids)}
          onRemove={(id) => unassignProgram(program.id, id)}
        />
      </aside>
    </div>
  )
}
