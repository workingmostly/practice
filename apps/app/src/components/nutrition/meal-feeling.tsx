"use client"

import { useState, useTransition } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { noteMeal } from "@/app/n/[token]/actions"
import { Button } from "@/components/ui/button"
import { Chip } from "@/components/ui/chip"
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { HUNGER, MEALS, MOODS, type Feeling, type Meal, type SharedNutrition } from "@/lib/nutrition"

/** How a meal left them feeling. All of it's optional, and clearing it takes the note away. */
export function MealFeeling({ token, day, meal, was, onSaved }: { token: string; day: string; meal: Meal; was?: Feeling; onSaved: (d: SharedNutrition) => void }) {
  const [hunger, setHunger] = useState(was?.hunger ?? null)
  const [mood, setMood] = useState(was?.mood ?? null)
  const [note, setNote] = useState(was?.note ?? "")
  const [pending, start] = useTransition()
  const pick = (label: string, options: readonly { value: string; label: string }[], value: string | null, set: (v: string | null) => void) => (
    <div role="group" aria-label={label}>
      <p className="mb-2 text-sm font-medium">{label}</p>
      <div className="flex flex-wrap gap-1.5">{options.map((o) => <Chip key={o.value} active={value === o.value} onClick={() => set(value === o.value ? null : o.value)}>{o.label}</Chip>)}</div>
    </div>
  )
  return (
    <>
      <DialogHeader className="text-left">
        <DialogTitle>How was {MEALS.find((m) => m.value === meal)!.label.toLowerCase()}?</DialogTitle>
        <DialogDescription>Your coach sees this next to your food.</DialogDescription>
      </DialogHeader>
      <form
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault()
          start(async () => {
            const res = await noteMeal(token, day, { meal, hunger: hunger as "hungry" | null, mood: mood as "good" | null, note: note.trim() || null })
            if (res.data) onSaved(res.data)
            else toast.error(res.error)
          })
        }}
      >
        {pick("Afterwards I felt", HUNGER, hunger, setHunger)}
        {pick("My mood", MOODS, mood, setMood)}
        <div className="grid gap-1.5">
          <Label htmlFor="meal-note">Anything else?</Label>
          <Textarea id="meal-note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Bloated about an hour later" />
        </div>
        <Button type="submit" size="lg" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : null} Save</Button>
      </form>
    </>
  )
}
