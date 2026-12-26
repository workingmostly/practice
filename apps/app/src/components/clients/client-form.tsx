"use client"

import { startTransition, useActionState, useEffect, useRef, useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { NativeSelect } from "@/components/ui/native-select"
import { CONTACT_METHODS, nutritionAppsFor, TRAINING_APPS, trainingAppsFor } from "@/lib/clients"
import { ALL_OFFERS, coachesFood, coachesNutrition, coachesTraining, type Offers } from "@/lib/offers"
import type { Tables } from "@/lib/supabase/types"
import type { PlanGate } from "@/lib/plan"
import type { FormState } from "@/app/(app)/clients/actions"
import { AppSelect, ContactSelect, StatusSelect } from "./app-select"
import { PhotoField, type PhotoChange } from "./client-photo"
import { GoalsPicker } from "./goals-picker"

export type Option = { id: string; name: string }

export function ClientForm({
  action, client, programs, plans, submitLabel, onDone, onGate, note, draft, offers = ALL_OFFERS,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>
  client?: Partial<Tables<"clients">>
  /** The plans and photo picked in a form being filled in again. */
  draft?: { program: string; plan: string; photo?: File }
  programs?: Option[]
  plans?: Option[]
  submitLabel: string
  onDone?: (id?: string, monthly?: number | null) => void
  /** The plan needs something first. What they typed comes back, to send again. */
  onGate?: (gate: PlanGate, form: FormData) => void
  /** Beside the button. */
  note?: string
  /** Hides the training or nutrition fields a practice doesn't use, keeping whatever was saved. */
  offers?: Offers
}) {
  const training = coachesTraining(offers)
  const nutrition = coachesNutrition(offers)
  const [state, formAction, pending] = useActionState(action, null)
  const [contact, setContact] = useState<string>(client?.preferred_contact ?? "whatsapp")
  const [photo, setPhoto] = useState<PhotoChange>(draft?.photo)
  const sent = useRef<FormData | null>(null)
  const startedRef = useRef<HTMLInputElement>(null)
  // A new client starts today. Read the date on the device after render, so the server never does.
  useEffect(() => {
    if (!client?.started_on && !client?.id && startedRef.current && !startedRef.current.value) startedRef.current.value = localToday()
  }, [client])
  const placeholder = CONTACT_METHODS.find((m) => m.value === contact)?.placeholder

  useEffect(() => {
    if (state?.ok) onDone?.(state.id, state.monthly)
    else if (state?.gate && sent.current) onGate?.(state.gate, sent.current)
    // Only react to a new result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])
  useEffect(() => {
    if (state?.error && !state.gate) toast.error(state.error)
  }, [state])

  return (
    // Sent by hand rather than with action={}, which would clear what they typed if it's turned down.
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); if (photo) form.set("photo", photo); else if (photo === null) form.set("remove_photo", "1"); sent.current = form; startTransition(() => formAction(form)) }}>
      <PhotoField name={client?.name ?? ""} saved={client?.avatar_url} value={photo} onChange={setPhoto} />
      <Row>
        <Field label="Name" htmlFor="name">
          <Input id="name" name="name" required maxLength={120} defaultValue={client?.name ?? ""} autoFocus={!client?.id} />
        </Field>
        <Field label="Status" htmlFor="status">
          <StatusSelect id="status" name="status" defaultValue={client?.status ?? "active"} />
        </Field>
      </Row>
      <Row>
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" defaultValue={client?.email ?? ""} />
        </Field>
        <Field label="Phone number" htmlFor="phone">
          <Input id="phone" name="phone" type="tel" defaultValue={client?.phone ?? ""} />
        </Field>
      </Row>
      <Field label="Goals" htmlFor="goals">
        <GoalsPicker id="goals" name="goals" defaultValue={client?.goals ?? []} />
      </Field>
      <Row>
        <Field label="Preferred contact method" htmlFor="preferred_contact">
          <ContactSelect id="preferred_contact" name="preferred_contact" value={contact} onValueChange={setContact} />
        </Field>
        <Field label="Number, address or handle" htmlFor="contact_handle">
          <Input id="contact_handle" name="contact_handle" placeholder={placeholder} defaultValue={client?.contact_handle ?? ""} />
        </Field>
      </Row>
      <Row>
        {training ? (
          <Field label="Training app" htmlFor="training_app">
            <AppSelect id="training_app" name="training_app" apps={keep(trainingAppsFor(offers), TRAINING_APPS, client?.training_app)} defaultValue={client?.training_app ?? null} />
          </Field>
        ) : <input type="hidden" name="training_app" value={client?.training_app ?? ""} />}
        {coachesFood(offers) ? (
          <Field label="Nutrition app" htmlFor="nutrition_app">
            <AppSelect id="nutrition_app" name="nutrition_app" apps={nutritionAppsFor(offers)} defaultValue={client?.nutrition_app ?? null} />
          </Field>
        ) : <input type="hidden" name="nutrition_app" value={client?.nutrition_app ?? ""} />}
      </Row>
      {(programs && training) || (plans && nutrition) ? (
        <Row>
          {programs && training ? (
            <Field label="Training plan" htmlFor="program_id">
              <NativeSelect id="program_id" name="program_id" defaultValue={draft?.program ?? ""}>
                <option value="">None yet</option>
                {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </NativeSelect>
            </Field>
          ) : null}
          {plans && nutrition ? (
            <Field label="Nutrition plan" htmlFor="nutrition_plan_id">
              <NativeSelect id="nutrition_plan_id" name="nutrition_plan_id" defaultValue={draft?.plan ?? ""}>
                <option value="">None yet</option>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </NativeSelect>
            </Field>
          ) : null}
        </Row>
      ) : null}
      <Field label="Started" htmlFor="started_on">
        <Input id="started_on" name="started_on" type="date" className="sm:w-1/2" ref={startedRef} defaultValue={client?.started_on ?? ""} />
      </Field>
      <Field label="Notes" htmlFor="notes">
        <Textarea
          id="notes"
          name="notes"
          maxLength={20000}
          className="min-h-24"
          placeholder="Anything else: injuries, schedule, what they've tried before, what motivates them…"
          defaultValue={client?.notes ?? ""}
        />
      </Field>
      <div className="flex items-center justify-end gap-4 pt-1">
        {note ? <p className="mr-auto text-sm text-muted-foreground">{note}</p> : null}
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

/** The one they already use stays in the list, even if it goes with something the practice has stopped coaching. */
const keep = <T extends { value: string }>(apps: readonly T[], all: readonly T[], current?: string | null) => all.filter((a) => apps.includes(a) || a.value === current)

function Row({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>
}

export function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  )
}

/** Today's date (YYYY-MM-DD) on the coach's device, worked out when the form opens. */
function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}
