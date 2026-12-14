"use client"

import { useActionState, useState } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { createProgram } from "@/app/(app)/programs/actions"
import { SPLITS } from "@/lib/clients"

export function NewProgramForm({ templates }: { templates: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createProgram, null)
  const [template, setTemplate] = useState("")

  return (
    <form action={action} className="grid gap-5">
      {templates.length ? (
        <div className="grid gap-1.5">
          <Label htmlFor="template_id">Start from</Label>
          <NativeSelect id="template_id" name="template_id" value={template} onChange={(e) => setTemplate(e.target.value)}>
            <option value="">A blank program</option>
            {templates.map((t) => <option key={t.id} value={t.id}>Template: {t.name}</option>)}
          </NativeSelect>
        </div>
      ) : null}
      <div className="grid gap-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" required maxLength={120} placeholder="Strength block 1" autoFocus />
      </div>
      {!template ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="split">Split</Label>
            <NativeSelect id="split" name="split" defaultValue="full_body">
              {SPLITS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </NativeSelect>
            <p className="text-xs text-muted-foreground">Practice sets up the days for you.</p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="weeks">Weeks (optional)</Label>
            <Input id="weeks" name="weeks" type="number" min={1} max={52} placeholder="8" />
          </div>
        </div>
      ) : null}
      {!template ? (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox name="is_template" /> This is a template
        </label>
      ) : null}
      {state?.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? <Loader2 className="animate-spin" /> : null} Create program
      </Button>
    </form>
  )
}
