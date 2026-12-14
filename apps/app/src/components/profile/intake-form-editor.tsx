"use client"

import { useState, useTransition } from "react"
import { ArrowDown, ArrowUp, Loader2, Plus, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { saveIntakeForm, type IntakeFormInput } from "@/app/(app)/profile/actions"
import { PROFILE_HOST, type FormField } from "@/lib/profile"
import { EditorWithPreview } from "./editor-with-preview"
import { EnquiryForm } from "./enquiry-form"

const TYPES: { value: FormField["type"]; label: string }[] = [
  { value: "short", label: "Short answer" },
  { value: "long", label: "Paragraph" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "select", label: "Choice" },
]
const LOCKED = new Set(["name", "email"])

/** The questions on the coach's enquiry form. Answers arrive in the Inbox. */
export function IntakeFormEditor({ handle, initial }: { handle: string; initial: IntakeFormInput }) {
  const [f, setF] = useState(initial)
  const [dirty, setDirty] = useState(false)
  const [saving, start] = useTransition()
  const edit = (patch: Partial<IntakeFormInput>) => { setF((x) => ({ ...x, ...patch })); setDirty(true) }
  const editField = (i: number, patch: Partial<FormField>) => edit({ fields: f.fields.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  const move = (i: number, to: number) => {
    if (to < 0 || to >= f.fields.length) return
    const list = [...f.fields]
    const [x] = list.splice(i, 1)
    list.splice(to, 0, x)
    edit({ fields: list })
  }

  return (
    <EditorWithPreview
      url={`${PROFILE_HOST}/${handle}#enquire`}
      preview={
        <div className="min-h-full bg-sidebar px-4 py-8" style={{ backgroundImage: "radial-gradient(var(--border) 1px, transparent 1px)", backgroundSize: "16px 16px" }}>
          <section className="mx-auto max-w-[560px] rounded-2xl border border-border bg-background p-5 shadow-[0_1px_3px_rgba(17,17,17,.05)] sm:p-7">
            <h3 className="text-lg font-semibold tracking-[-0.01em]">{f.title}</h3>
            {f.intro ? <p className="mt-1 text-sm text-muted-foreground">{f.intro}</p> : null}
            <div className="mt-5">
              <EnquiryForm handle={handle} preview form={{ title: f.title, intro: f.intro ?? null, success_message: f.success_message, fields: f.fields.filter((x) => x.label) as FormField[] }} />
            </div>
          </section>
        </div>
      }
      editor={
      <div className="grid content-start gap-5">
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={f.published ?? true} onCheckedChange={(v) => edit({ published: v })} /> Show the form on your profile
        </label>
        <div className="grid gap-1.5">
          <Label htmlFor="if-title">Title</Label>
          <Input id="if-title" value={f.title} onChange={(e) => edit({ title: e.target.value })} maxLength={120} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="if-intro">Introduction</Label>
          <Textarea id="if-intro" value={f.intro ?? ""} onChange={(e) => edit({ intro: e.target.value || null })} maxLength={1000} placeholder="Tell me a bit about you and I'll reply within a day." />
        </div>

        <div className="grid gap-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Questions</h2>
            <Button
              size="sm"
              variant="outline"
              disabled={f.fields.length >= 20}
              onClick={() => edit({ fields: [...f.fields, { id: `q_${Date.now().toString(36)}`, label: "", type: "short", required: false }] })}
            >
              <Plus /> Add question
            </Button>
          </div>
          {f.fields.map((q, i) => (
            <div key={q.id} className="grid gap-2 rounded-xl border border-hairline p-3">
              <div className="flex gap-2">
                <Input aria-label="Question" value={q.label} onChange={(e) => editField(i, { label: e.target.value })} placeholder="Question" maxLength={200} />
                <NativeSelect aria-label="Answer type" className="w-40 shrink-0" value={q.type} disabled={LOCKED.has(q.id)} onChange={(e) => editField(i, { type: e.target.value as FormField["type"], options: e.target.value === "select" ? q.options ?? ["Option 1"] : undefined })}>
                  {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </NativeSelect>
              </div>
              {q.type === "select" ? (
                <Textarea
                  aria-label="Options, one per line"
                  value={(q.options ?? []).join("\n")}
                  onChange={(e) => editField(i, { options: e.target.value.split("\n").map((o) => o.slice(0, 100)).slice(0, 20) })}
                  onBlur={() => editField(i, { options: (q.options ?? []).map((o) => o.trim()).filter(Boolean) })}
                  placeholder="One option per line"
                  className="min-h-20"
                />
              ) : null}
              <div className="flex items-center gap-1">
                <label className="mr-auto flex items-center gap-2 text-sm text-muted-foreground">
                  <Checkbox checked={q.required} disabled={LOCKED.has(q.id)} onCheckedChange={(v) => editField(i, { required: v === true })} /> Required
                </label>
                <Button size="icon-sm" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp /></Button>
                <Button size="icon-sm" variant="ghost" aria-label="Move down" disabled={i === f.fields.length - 1} onClick={() => move(i, i + 1)}><ArrowDown /></Button>
                {!LOCKED.has(q.id) ? <Button size="icon-sm" variant="ghost" aria-label="Remove question" onClick={() => edit({ fields: f.fields.filter((_, j) => j !== i) })}><X /></Button> : null}
              </div>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">Name and email are always asked, so you can reply.</p>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="if-thanks">Thank-you message</Label>
          <Input id="if-thanks" value={f.success_message} onChange={(e) => edit({ success_message: e.target.value })} maxLength={500} />
        </div>

        <div className="sticky bottom-3 z-10 flex items-center gap-3 rounded-xl border border-hairline bg-background p-3 shadow-card">
          <span className="flex-1 text-sm text-muted-foreground">{saving ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved"}</span>
          <Button
            disabled={!dirty || saving}
            onClick={() => start(async () => {
              const res = await saveIntakeForm(f)
              if (res.error) toast.error(res.error)
              else { setDirty(false); toast.success("Form saved") }
            })}
          >
            {saving ? <Loader2 className="animate-spin" /> : null} Save form
          </Button>
        </div>
      </div>

      }
    />
  )
}
