"use client"

import { useState } from "react"
import { Check, ChevronDown, Plus, X } from "lucide-react"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { GOAL_PRESETS, MAX_GOAL_LENGTH, MAX_GOALS } from "@/lib/clients"
import { cn } from "@/lib/utils"

/**
 * Chooses any number of a client's goals from common presets, or adds the coach's own.
 * Each chosen goal posts with the form as a `name` value.
 */
export function GoalsPicker({ id, name, defaultValue = [] }: { id: string; name: string; defaultValue?: string[] }) {
  const [goals, setGoals] = useState<string[]>(defaultValue)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  const has = (g: string) => goals.some((x) => x.toLowerCase() === g.toLowerCase())
  const toggle = (g: string) =>
    setGoals((list) => (has(g) ? list.filter((x) => x.toLowerCase() !== g.toLowerCase()) : list.length < MAX_GOALS ? [...list, g] : list))
  const custom = query.trim().slice(0, MAX_GOAL_LENGTH)
  const own = goals.filter((g) => !GOAL_PRESETS.some((p) => p.toLowerCase() === g.toLowerCase()))
  const full = goals.length >= MAX_GOALS
  const canAdd = Boolean(custom) && !has(custom) && !GOAL_PRESETS.some((p) => p.toLowerCase() === custom.toLowerCase())

  return (
    <>
      {goals.map((g) => <input key={g} type="hidden" name={name} value={g} />)}
      <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQuery("") }}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            className="flex min-h-9 w-full items-center gap-1.5 rounded-lg border border-input bg-background py-1 pr-2 pl-1.5 text-left text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex min-w-0 flex-1 flex-wrap gap-1">
              {goals.length ? goals.map((g) => (
                <span key={g} className="inline-flex max-w-full items-center gap-0.5 rounded-md bg-muted py-0.5 pr-0.5 pl-2 text-xs font-medium">
                  <span className="truncate">{g}</span>
                  <span
                    role="button"
                    tabIndex={-1}
                    aria-label={`Remove ${g}`}
                    className="rounded p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(g) }}
                  >
                    <X className="size-3" />
                  </span>
                </span>
              )) : <span className="px-1.5 text-muted-foreground">Choose goals</span>}
            </span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-64 p-0">
          <Command>
            <CommandInput placeholder="Search or add a goal…" value={query} onValueChange={setQuery} maxLength={MAX_GOAL_LENGTH} />
            <CommandList className="max-h-72">
              {canAdd ? null : <CommandEmpty className="py-3 text-center text-sm text-muted-foreground">No matching goals.</CommandEmpty>}
              {canAdd ? (
                <CommandGroup forceMount>
                  <CommandItem value={`add:${custom}`} disabled={full} onSelect={() => { toggle(custom); setQuery("") }} forceMount>
                    <Plus /> Add “{custom}”
                  </CommandItem>
                </CommandGroup>
              ) : null}
              {own.length ? (
                <CommandGroup heading="Your goals">
                  {own.map((g) => <GoalItem key={g} label={g} checked onSelect={() => toggle(g)} />)}
                </CommandGroup>
              ) : null}
              <CommandGroup heading="Common goals">
                {GOAL_PRESETS.map((g) => <GoalItem key={g} label={g} checked={has(g)} disabled={full && !has(g)} onSelect={() => toggle(g)} />)}
              </CommandGroup>
              {full ? (
                <>
                  <CommandSeparator />
                  <p className="px-3 py-2 text-xs text-muted-foreground">Up to {MAX_GOALS} goals. Remove one to add another.</p>
                </>
              ) : null}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </>
  )
}

function GoalItem({ label, checked, disabled, onSelect }: { label: string; checked: boolean; disabled?: boolean; onSelect: () => void }) {
  return (
    <CommandItem value={label} disabled={disabled} onSelect={onSelect}>
      <span className={cn("grid size-4 shrink-0 place-items-center rounded-[4px] border", checked ? "border-foreground bg-foreground text-background" : "border-input")}>
        {checked ? <Check className="size-3" strokeWidth={3} /> : null}
      </span>
      {label}
    </CommandItem>
  )
}
