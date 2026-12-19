"use client"

import { Fragment, useActionState, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Check, Loader2, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createProgram } from "@/app/(app)/training/actions"
import { SPLITS } from "@/lib/clients"
import { STARTER_PROGRAMS } from "@/lib/starter-programs"
import { cn } from "@/lib/utils"

type Start = { key: string; title: string; detail: string; split?: string; template?: string }

/**
 * "New training plan" opens from the button, or from ?new=1 (the command palette, Home and the client panel
 * link there). Creating it goes straight to the program builder.
 */
export function NewProgram({ templates, size = "sm" }: { templates: { id: string; name: string; days: string[] }[]; size?: "sm" | "default" }) {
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
      <Button size={size} onClick={() => setOpen(true)}>
        <Plus /> New training plan
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>New training plan</DialogTitle>
            <DialogDescription>Pick a starting point. You can change every day and exercise next.</DialogDescription>
          </DialogHeader>
          {open ? <NewProgramForm templates={templates} /> : null}
        </DialogContent>
      </Dialog>
    </>
  )
}

function NewProgramForm({ templates }: { templates: { id: string; name: string; days: string[] }[] }) {
  const [state, action, pending] = useActionState(createProgram, null)
  const starts: Start[] = [
    ...templates.map((t) => ({ key: `t:${t.id}`, title: t.name, detail: dayList(t.days), template: t.id })),
    ...SPLITS.filter((s) => s.value !== "custom").map((s) => ({ key: s.value, title: s.label, detail: starterDetail(s.value), split: s.value })),
    { key: "custom", title: "Blank", detail: "One empty day to build from", split: "custom" },
  ]
  const [key, setKey] = useState(starts[0].key)
  const start = starts.find((s) => s.key === key) ?? starts[0]
  // The name follows the starting point until the coach types their own.
  const [name, setName] = useState<string | null>(null)
  const defaultName = start.key === "custom" ? "" : start.title

  return (
    <form action={action} className="grid gap-5">
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Start from</legend>
        {templates.length ? <p className="text-xs text-muted-foreground">Your templates</p> : null}
        <div className="grid gap-2 sm:grid-cols-2">
          {starts.map((s, i) => (
            <Fragment key={s.key}>
              {templates.length && i === templates.length ? (
                <p className="pt-2 text-xs text-muted-foreground sm:col-span-2">Splits</p>
              ) : null}
              <label
                className={cn(
                  "relative flex cursor-pointer flex-col gap-0.5 rounded-xl border border-input px-3.5 py-3 transition-colors hover:bg-muted/50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/50",
                  key === s.key && "border-foreground bg-muted/40",
                )}
              >
                <input type="radio" name="start" value={s.key} checked={key === s.key} onChange={() => setKey(s.key)} className="sr-only" />
                <span className="pr-6 text-sm font-medium">{s.title}</span>
                <span className="text-xs text-muted-foreground">{s.detail}</span>
                {key === s.key ? <Check className="absolute top-3 right-3 size-4" /> : null}
              </label>
            </Fragment>
          ))}
        </div>
      </fieldset>
      {start.template ? <input type="hidden" name="template_id" value={start.template} /> : <input type="hidden" name="split" value={start.split} />}

      <div className="grid gap-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" required maxLength={120} value={name ?? defaultName} onChange={(e) => setName(e.target.value)} />
        <p className="text-xs text-muted-foreground">Make it easy to find later, like the client or goal it’s for.</p>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="weeks">Length in weeks <span className="font-normal text-muted-foreground">(optional)</span></Label>
        <Input id="weeks" name="weeks" type="number" inputMode="numeric" min={1} max={52} className="w-28" />
        <p className="text-xs text-muted-foreground">Leave empty if it runs until you change it.</p>
      </div>

      {!start.template ? (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox name="is_template" /> Save as a template to reuse
        </label>
      ) : null}

      {state?.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null} Create plan
        </Button>
      </div>
    </form>
  )
}

/** E.g. "3 days, 15 exercises: Push, Pull, Legs". */
function starterDetail(split: string) {
  const days = STARTER_PROGRAMS[split] ?? []
  const count = days.reduce((n, d) => n + d.exercises.length, 0)
  return `${days.length} days, ${count} exercises: ${days.map((d) => d.name).join(", ")}`
}

const dayList = (days: string[]) => (days.length ? `${days.length} ${days.length === 1 ? "day" : "days"}: ${days.join(", ")}` : "No days yet")
