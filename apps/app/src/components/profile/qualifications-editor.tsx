"use client"

import { useTransition } from "react"
import { Award, BadgeCheck, Clock, FileText, Loader2, Paperclip, Plus, ShieldQuestion, X } from "lucide-react"
import { toast } from "sonner"
import { openLater } from "@/lib/open-later"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { certificateLink, uploadCertificate } from "@/app/(app)/profile/actions"
import type { SavedQualification } from "@/lib/data/profile"
import { formatDay } from "@/lib/format"
import { registerFor, REGISTERS, verifiedLabel } from "@/lib/qualifications"
import { EmptyState } from "@/components/empty-state"

/** A qualification being edited. `checked` is a fingerprint of what Practice last saw, to tell when an edit undoes verification. */
export type QualificationDraft = {
  key: string
  id?: string
  title: string
  awarding_body: string
  year: string
  certificate_number: string
  register_url: string
  certificate_path: string | null
  published: boolean
  status: string
  requested_at: string | null
  verified_method: string | null
  reviewed_at: string | null
  review_note: string | null
  checked: string
}

const fingerprint = (q: Pick<QualificationDraft, "title" | "awarding_body" | "year" | "certificate_number" | "register_url" | "certificate_path">) =>
  JSON.stringify([q.title.trim(), q.awarding_body.trim(), q.year.trim(), q.certificate_number.trim(), q.register_url.trim(), q.certificate_path])

export function toDraft(q: SavedQualification): QualificationDraft {
  const d = {
    key: q.id, id: q.id, title: q.title, awarding_body: q.awarding_body, year: q.year?.toString() ?? "",
    certificate_number: q.certificate_number ?? "", register_url: q.register_url ?? "", certificate_path: q.certificate_path,
    published: q.published, status: q.status, requested_at: q.requested_at, verified_method: q.verified_method,
    reviewed_at: q.reviewed_at, review_note: q.review_note,
  }
  return { ...d, checked: fingerprint(d) }
}

/** Whether the draft still matches what Practice verified, so the preview and the badge stay honest. */
export const stillVerified = (q: QualificationDraft) => q.status === "verified" && fingerprint(q) === q.checked

export function QualificationsEditor({
  list, onChange, dirty, requesting, onRequest,
}: {
  list: QualificationDraft[]
  onChange: (list: QualificationDraft[]) => void
  dirty: boolean
  requesting: string | null
  onRequest: (id: string, ask: boolean) => void
}) {
  const edit = (i: number, patch: Partial<QualificationDraft>) => onChange(list.map((q, j) => (j === i ? { ...q, ...patch } : q)))
  const add = () => onChange([...list, {
    key: crypto.randomUUID(), title: "", awarding_body: "", year: "", certificate_number: "", register_url: "", certificate_path: null,
    published: true, status: "unverified", requested_at: null, verified_method: null, reviewed_at: null, review_note: null, checked: "",
  }])

  return (
    <section className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Qualifications</h2>
          <p className="text-sm text-muted-foreground">Practice can verify them, so visitors know they’re real.</p>
        </div>
        <Button size="sm" variant="outline" disabled={list.length >= 20} onClick={add}><Plus /> Add</Button>
      </div>

      {list.length ? list.map((q, i) => (
        <QualificationRow
          key={q.key}
          q={q}
          onEdit={(patch) => edit(i, patch)}
          onRemove={() => onChange(list.filter((_, j) => j !== i))}
          dirty={dirty}
          requesting={requesting === q.id}
          onRequest={(ask) => q.id && onRequest(q.id, ask)}
        />
      )) : (
        <EmptyState icon={Award} title="No qualifications yet" size="compact" className="max-w-none rounded-xl border border-dashed border-hairline py-6">
          Add your certificates and registrations: Level 3 Personal Trainer, Registered Nutritionist, and so on.
        </EmptyState>
      )}

      <details className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
        <summary className="cursor-pointer font-medium text-foreground">How verification works</summary>
        <div className="mt-2 grid gap-2">
          <p>
            Ask Practice to verify a qualification and someone on the Practice team checks it by hand: on a public register when you’ve linked to your entry,
            or against the certificate you upload. Verified ones get a badge on your profile saying how and when they were checked. Nothing is checked automatically.
          </p>
          <p>Registers we can check against:</p>
          <ul className="grid gap-0.5">
            {REGISTERS.map((r) => (
              <li key={r.name}><a href={r.search} target="_blank" rel="noreferrer" className="font-medium text-foreground hover:underline">{r.name}</a> · {r.for}</li>
            ))}
          </ul>
          <p>Certificates and certificate numbers are private: only you and the Practice team can see them. Change what was checked and it needs checking again.</p>
        </div>
      </details>
    </section>
  )
}

function QualificationRow({
  q, onEdit, onRemove, dirty, requesting, onRequest,
}: {
  q: QualificationDraft
  onEdit: (patch: Partial<QualificationDraft>) => void
  onRemove: () => void
  dirty: boolean
  requesting: boolean
  onRequest: (ask: boolean) => void
}) {
  const [uploading, startUpload] = useTransition()
  const [opening, startOpen] = useTransition()
  const register = registerFor(q.register_url)
  const changedSinceCheck = q.status === "verified" && !stillVerified(q)

  return (
    <div className="grid gap-3 rounded-xl border border-hairline p-3">
      <div className="flex gap-2">
        <Input aria-label="Qualification" value={q.title} onChange={(e) => onEdit({ title: e.target.value })} placeholder="Qualification, e.g. Level 3 Personal Trainer" maxLength={120} className="font-medium" />
        <Button size="icon" variant="ghost" aria-label="Remove qualification" onClick={onRemove}><X /></Button>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_84px] gap-3">
        <Input aria-label="Awarding body" value={q.awarding_body} onChange={(e) => onEdit({ awarding_body: e.target.value })} placeholder="Awarded by, e.g. Active IQ" maxLength={120} />
        <Input aria-label="Year" inputMode="numeric" value={q.year} onChange={(e) => onEdit({ year: e.target.value.replace(/\D/g, "").slice(0, 4) })} placeholder="Year" />
      </div>
      <div className="grid gap-3 @md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Input aria-label="Certificate or registration number (private)" value={q.certificate_number} onChange={(e) => onEdit({ certificate_number: e.target.value })} placeholder="Certificate no. (private)" maxLength={80} />
        <div className="grid gap-1">
          <Input aria-label="Register link" type="url" value={q.register_url} onChange={(e) => onEdit({ register_url: e.target.value })} placeholder="Link to your register entry: https://…" />
          {q.register_url.trim() ? (
            <span className="text-xs text-muted-foreground">{register ? `${register.name} register` : "Not a register Practice knows. It can still be checked by hand."}</span>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {q.certificate_path ? (
          <>
            <Button
              size="sm"
              variant="outline"
              disabled={opening}
              onClick={() => startOpen(() => openLater(() => certificateLink(q.certificate_path!), (e) => void toast.error(e)))}
            >
              {opening ? <Loader2 className="animate-spin" /> : <FileText />} Certificate
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onEdit({ certificate_path: null })}>Remove</Button>
          </>
        ) : (
          <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-input px-3 text-sm hover:bg-muted">
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <Paperclip className="size-4" />} Upload certificate
            <input
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ""
                if (!file) return
                const fd = new FormData()
                fd.set("file", file)
                startUpload(async () => {
                  const res = await uploadCertificate(fd)
                  if (res.error) toast.error(res.error)
                  else onEdit({ certificate_path: res.path! })
                })
              }}
            />
          </label>
        )}
        <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
          <Switch live checked={q.published} onCheckedChange={(v) => onEdit({ published: v })} /> Show on profile
        </label>
      </div>

      <Status q={q} changedSinceCheck={changedSinceCheck} dirty={dirty} requesting={requesting} onRequest={onRequest} />
    </div>
  )
}

function Status({ q, changedSinceCheck, dirty, requesting, onRequest }: { q: QualificationDraft; changedSinceCheck: boolean; dirty: boolean; requesting: boolean; onRequest: (ask: boolean) => void }) {
  const canAsk = Boolean(q.register_url.trim() || q.certificate_path)
  const blocked = !q.id ? "Save first, then ask Practice to verify it." : dirty ? "Save your changes first." : !canAsk ? "Add a register link or upload the certificate, so there’s something to check." : null
  const ask = (label: string) => (
    <Button size="sm" variant="outline" disabled={Boolean(blocked) || requesting} onClick={() => onRequest(true)} title={blocked ?? undefined}>
      {requesting ? <Loader2 className="animate-spin" /> : null} {label}
    </Button>
  )

  if (changedSinceCheck) {
    return <Line icon={<ShieldQuestion className="text-amber-600 dark:text-amber-400" />} text="Verified, but you’ve changed what was checked. Once you save, it needs checking again." />
  }
  if (q.status === "verified") {
    return (
      <Line
        icon={<BadgeCheck className="text-success" />}
        text={<><b className="font-medium text-foreground">Verified.</b> {verifiedLabel(q.verified_method as "register" | "certificate" | null, q.register_url || null)}{q.reviewed_at ? `, ${formatDay(q.reviewed_at)}` : ""}.</>}
      />
    )
  }
  if (q.status === "pending") {
    return (
      <Line icon={<Clock className="text-muted-foreground" />} text={<>Waiting for Practice to check it{q.requested_at ? ` (asked ${formatDay(q.requested_at)})` : ""}.</>}>
        <Button size="sm" variant="ghost" disabled={requesting} onClick={() => onRequest(false)}>Withdraw</Button>
      </Line>
    )
  }
  if (q.status === "rejected") {
    return (
      <Line icon={<ShieldQuestion className="text-destructive" />} text={<>Practice couldn’t verify this{q.review_note ? `: “${q.review_note}”` : "."}</>}>
        {ask("Ask again")}
      </Line>
    )
  }
  return (
    <Line icon={<ShieldQuestion className="text-muted-foreground" />} text={blocked && q.id && !dirty ? blocked : "Not verified."}>
      {ask("Ask Practice to verify")}
    </Line>
  )
}

function Line({ icon, text, children }: { icon: React.ReactNode; text: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-hairline pt-3 text-sm text-muted-foreground [&>svg]:size-4 [&>svg]:shrink-0">
      {icon}
      <span className="min-w-0 flex-1">{text}</span>
      {children}
    </div>
  )
}
