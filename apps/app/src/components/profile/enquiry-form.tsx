"use client"

import { useState, useTransition } from "react"
import { CheckCircle2, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { submitEnquiry } from "@/app/p/[handle]/actions"
import type { PublicProfile } from "@/lib/profile"

export function EnquiryForm({ handle, form, preview = false }: { handle: string; form: NonNullable<PublicProfile["form"]>; preview?: boolean }) {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  if (sent) {
    return (
      <div className="grid place-items-center gap-2 py-8 text-center">
        <CheckCircle2 className="size-8 text-emerald-600" />
        <p className="max-w-sm">{form.success_message}</p>
      </div>
    )
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (preview) return
        const data = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>
        setError(null)
        start(async () => {
          const res = await submitEnquiry(handle, data)
          if (res.error) setError(res.error)
          else setSent(true)
        })
      }}
    >
      {form.fields.map((f) => (
        <div key={f.id} className="grid gap-1.5">
          <Label htmlFor={`f-${f.id}`}>{f.label}{f.required ? "" : <span className="font-normal text-muted-foreground"> (optional)</span>}</Label>
          {f.type === "long" ? (
            <Textarea id={`f-${f.id}`} name={f.id} required={f.required} maxLength={4000} className="min-h-24" />
          ) : f.type === "select" ? (
            <NativeSelect id={`f-${f.id}`} name={f.id} required={f.required} defaultValue="">
              <option value="" disabled>Choose…</option>
              {(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
            </NativeSelect>
          ) : (
            <Input
              id={`f-${f.id}`}
              name={f.id}
              required={f.required}
              maxLength={300}
              type={f.type === "email" ? "email" : f.type === "phone" ? "tel" : "text"}
              autoComplete={f.id === "name" ? "name" : f.type === "email" ? "email" : f.type === "phone" ? "tel" : undefined}
            />
          )}
        </div>
      ))}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" size="lg" disabled={pending || preview}>
        {pending ? <Loader2 className="animate-spin" /> : null} Send
      </Button>
      {preview ? <p className="text-center text-xs text-muted-foreground">Preview: the form is switched off here.</p> : null}
    </form>
  )
}
