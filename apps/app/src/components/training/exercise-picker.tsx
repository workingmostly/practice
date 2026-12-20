"use client"

import { useMemo, useRef, useState } from "react"
import { Check, Plus, Search, SearchX, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { searchExercises } from "@/lib/exercises/search"
import { EQUIPMENT, MUSCLES, type Equipment, type Exercise, type Muscle } from "@/lib/exercises/types"
import { cn } from "@/lib/utils"
import { AppMarks, ExerciseTile } from "./exercise-bits"
import { EmptyState } from "@/components/empty-state"

const MUSCLE_FILTERS: Muscle[] = ["chest", "shoulders", "triceps", "lats", "upper_back", "biceps", "quadriceps", "hamstrings", "glutes", "calves", "abdominals", "cardio"]
const SHOWN = 80
const EQUIPMENT_FILTERS: Equipment[] = ["barbell", "dumbbell", "machine", "cable", "kettlebell", "none"]

/**
 * Search the library and pick one or more exercises. Picks are numbered in the order they were
 * chosen and added in that order, so building a day is a few taps.
 */
export function ExercisePicker({
  open, onOpenChange, library, onAdd, onCreateCustom, single = false, title = "Add exercises",
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  library: Exercise[]
  onAdd: (exercises: Exercise[]) => void
  /** Makes an exercise that isn't in the library, named as typed. */
  onCreateCustom?: (name: string) => Exercise
  /** Swapping: picking one exercise adds it straight away. */
  single?: boolean
  title?: string
}) {
  const [query, setQuery] = useState("")
  const [muscle, setMuscle] = useState<Muscle | null>(null)
  const [equipment, setEquipment] = useState<Equipment | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const input = useRef<HTMLInputElement>(null)
  const results = useMemo(() => searchExercises(library, query, { muscle, equipment }), [library, query, muscle, equipment])

  const close = (v: boolean) => {
    if (!v) { setQuery(""); setPicked([]); setMuscle(null); setEquipment(null) }
    onOpenChange(v)
  }
  const byId = useMemo(() => new Map(library.map((e) => [e.id, e])), [library])
  const toggle = (id: string) => {
    if (single) { const ex = byId.get(id); if (ex) { onAdd([ex]); close(false) } return }
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }
  const add = () => { onAdd(picked.map((id) => byId.get(id)).filter(Boolean) as Exercise[]); close(false) }
  const typed = query.trim()
  const canCreate = Boolean(onCreateCustom && typed.length >= 2 && !library.some((e) => e.name.toLowerCase() === typed.toLowerCase()))
  const create = () => {
    if (!onCreateCustom) return
    const ex = onCreateCustom(typed.slice(0, 120))
    onAdd([...(picked.map((id) => byId.get(id)).filter(Boolean) as Exercise[]), ex])
    close(false)
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        showCloseButton={false}
        onOpenAutoFocus={(e) => { e.preventDefault(); input.current?.focus() }}
        className="flex h-[min(680px,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl"
      >
        <div className="border-b border-hairline px-4 pt-4 pb-3">
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="text-base">{title}</DialogTitle>
            <Button size="icon-sm" variant="ghost" aria-label="Close" onClick={() => close(false)}><X /></Button>
          </div>
          <DialogDescription className="sr-only">Search the exercise library by name, muscle or equipment.</DialogDescription>
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={input}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && results[0]) {
                  e.preventDefault()
                  if (e.metaKey || e.ctrlKey) { if (picked.length) add() } else toggle(results[0].id)
                }
              }}
              placeholder="Search exercises, e.g. rdl, incline press, glutes"
              className="h-10 w-full rounded-lg border border-input bg-background pr-3 pl-9 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/40"
            />
          </div>
          <div className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none]">
            {MUSCLE_FILTERS.map((m) => (
              <Chip key={m} active={muscle === m} onClick={() => setMuscle(muscle === m ? null : m)}>{MUSCLES[m]}</Chip>
            ))}
          </div>
          <div className="-mx-4 mt-1.5 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none]">
            {EQUIPMENT_FILTERS.map((q) => (
              <Chip key={q} subtle active={equipment === q} onClick={() => setEquipment(equipment === q ? null : q)}>{EQUIPMENT[q]}</Chip>
            ))}
          </div>
        </div>

        <ul className="min-h-0 flex-1 overflow-y-auto p-2" aria-label="Exercises">
          {results.length ? results.slice(0, SHOWN).map((ex) => {
            const n = picked.indexOf(ex.id)
            return (
              <li key={ex.id}>
                <button
                  type="button"
                  onClick={() => toggle(ex.id)}
                  aria-pressed={n >= 0}
                  className={cn("flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors", n >= 0 ? "bg-muted" : "hover:bg-muted/60")}
                >
                  <ExerciseTile exercise={ex} className="size-11" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{ex.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {MUSCLES[ex.muscle]}{ex.secondary.length ? `, ${ex.secondary.map((m) => MUSCLES[m]).join(", ")}` : ""} · {EQUIPMENT[ex.equipment]}
                    </span>
                  </span>
                  <AppMarks exercise={ex} />
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full border text-[11px] font-semibold tabular-nums",
                      n >= 0 ? "border-foreground bg-foreground text-background" : "border-input text-transparent",
                    )}
                  >
                    {n >= 0 ? (picked.length > 1 ? n + 1 : <Check className="size-3.5" />) : null}
                  </span>
                </button>
              </li>
            )
          }) : null}
          {results.length > SHOWN ? (
            <li className="px-4 py-4 text-center text-xs text-muted-foreground">
              Showing {SHOWN} of {results.length}. Search or filter to narrow it down.
            </li>
          ) : null}
          {canCreate ? (
            <li>
              <button type="button" onClick={create} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-muted/60">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-dashed border-input text-muted-foreground"><Plus className="size-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">Add “{typed}” as your own exercise</span>
                  <span className="block text-xs text-muted-foreground">For anything that isn&apos;t in the library. Clients add it by hand in their app.</span>
                </span>
              </button>
            </li>
          ) : null}
          {!results.length && !canCreate ? (
            <li><EmptyState icon={SearchX} title="No exercises match" size="compact">Try another name, or a muscle or piece of equipment.</EmptyState></li>
          ) : null}
        </ul>

        <div className="flex items-center gap-3 border-t border-hairline px-4 py-3">
          <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
            {picked.length ? `${picked.length} selected` : `${results.length} exercise${results.length === 1 ? "" : "s"}`}
          </p>
          <Button variant="ghost" onClick={() => close(false)}>Cancel</Button>
          {single ? null : (
            <Button onClick={add} disabled={!picked.length}>
              {picked.length > 1 ? `Add ${picked.length} exercises` : "Add exercise"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Chip({ active, subtle, onClick, children }: { active: boolean; subtle?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "h-7 shrink-0 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap transition-colors",
        active ? "border-foreground bg-foreground text-background" : subtle ? "border-transparent bg-muted text-muted-foreground hover:text-foreground" : "border-input hover:border-foreground/30",
      )}
    >
      {children}
    </button>
  )
}
