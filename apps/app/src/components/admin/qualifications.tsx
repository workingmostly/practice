"use client"

import { useState, useTransition } from "react"
import { ArrowUpRight, BadgeCheck, CircleCheck, FileText, Loader2, TriangleAlert } from "lucide-react"
import { toast } from "sonner"
import { openLater } from "@/lib/open-later"
import { adminCertificateLink, reviewQualification } from "@/app/(app)/admin/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { QualificationReview } from "@/lib/data/admin"
import { formatDay } from "@/lib/format"
import { PROFILE_HOST } from "@/lib/profile"
import { registerFor } from "@/lib/qualifications"
import { EmptyState } from "@/components/empty-state"

/** Requests to verify a qualification, oldest first, then recent decisions. */
export function QualificationReviews({ list }: { list: QualificationReview[] }) {
  const pending = list.filter((q) => q.status === "pending")
  const done = list.filter((q) => q.status !== "pending")
  return (
    <div className="grid gap-4">
      {pending.length ? (
        <ul className="grid gap-3">{pending.map((q) => <PendingRow key={q.id} q={q} />)}</ul>
      ) : (
        <EmptyState icon={CircleCheck} title="Nothing waiting to be checked" size="compact" className="rounded-lg border border-dashed border-hairline" />
      )}
      {done.length ? (
        <div>
          <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Recent decisions</h3>
          <ul className="mt-1 divide-y divide-hairline">{done.map((q) => <DoneRow key={q.id} q={q} />)}</ul>
        </div>
      ) : null}
    </div>
  )
}

function PendingRow({ q }: { q: QualificationReview }) {
  const [note, setNote] = useState("")
  const [pending, start] = useTransition()
  const register = registerFor(q.registerUrl)
  const decide = (decision: "verified" | "rejected", method: "register" | "certificate" | null) =>
    start(async () => {
      const res = await reviewQualification({ id: q.id, decision, method, note: note.trim() || null, handle: q.handle })
      if (res.error) toast.error(res.error)
      else toast.success(decision === "verified" ? "Marked verified" : "Sent back to the coach")
    })

  return (
    <li className="grid gap-3 rounded-lg border border-hairline p-3">
      <Details q={q} />
      <div className="grid gap-1.5 text-sm">
        {q.registerUrl ? (
          <div className="flex flex-wrap items-center gap-x-2">
            <a href={q.registerUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium hover:underline">
              Open register link <ArrowUpRight className="size-3.5" />
            </a>
            {register ? (
              <span className="text-muted-foreground">{register.name}</span>
            ) : (
              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400"><TriangleAlert className="size-3.5" /> Not a known register: check the site is genuine</span>
            )}
          </div>
        ) : null}
        {q.certificatePath ? <CertificateButton path={q.certificatePath} /> : null}
        <p className="text-xs text-muted-foreground">Check the name on the register or certificate matches the coach, and that the qualification, body and year match what they wrote.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (the coach sees it if you reject)" maxLength={500} className="h-8 min-w-48 flex-1" />
        <Button size="sm" disabled={pending || !q.registerUrl} onClick={() => decide("verified", "register")}>Verified on register</Button>
        <Button size="sm" disabled={pending || !q.certificatePath} onClick={() => decide("verified", "certificate")}>Verified certificate</Button>
        <Button size="sm" variant="outline" disabled={pending} onClick={() => decide("rejected", null)}>
          {pending ? <Loader2 className="animate-spin" /> : null} Reject
        </Button>
      </div>
    </li>
  )
}

function DoneRow({ q }: { q: QualificationReview }) {
  const [pending, start] = useTransition()
  return (
    <li className="flex flex-wrap items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1"><Details q={q} compact /></div>
      <div className="text-right text-xs text-muted-foreground">
        <div className={q.status === "verified" ? "inline-flex items-center gap-1 font-medium text-success" : "font-medium text-foreground"}>
          {q.status === "verified" ? <><BadgeCheck className="size-3.5" /> Verified ({q.verifiedMethod === "certificate" ? "certificate" : "register"})</> : "Rejected"}
        </div>
        <div>{q.reviewer ?? "An admin"}{q.reviewedAt ? ` · ${formatDay(q.reviewedAt)}` : ""}</div>
        {q.note ? <div className="max-w-64 truncate" title={q.note}>“{q.note}”</div> : null}
      </div>
      {q.status === "verified" ? (
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => start(async () => {
            const res = await reviewQualification({ id: q.id, decision: "unverified", method: null, note: null, handle: q.handle })
            if (res.error) toast.error(res.error)
            else toast.success("Verification taken back")
          })}
        >
          Take back
        </Button>
      ) : null}
    </li>
  )
}

function Details({ q, compact = false }: { q: QualificationReview; compact?: boolean }) {
  return (
    <div className="min-w-0 text-sm">
      <div className="font-medium">{q.title}</div>
      <div className="text-muted-foreground">
        {[q.awardingBody, q.year].filter(Boolean).join(" · ")}
        {q.certificateNumber && !compact ? <> · No. <span className="font-mono">{q.certificateNumber}</span></> : null}
      </div>
      <div className="text-xs text-muted-foreground">
        {q.practice} · <a href={`/p/${q.handle}`} target="_blank" rel="noreferrer" className="hover:text-foreground hover:underline">{PROFILE_HOST}/{q.handle}</a>
        {q.requestedAt && !compact ? ` · asked ${formatDay(q.requestedAt)}` : ""}
      </div>
    </div>
  )
}

function CertificateButton({ path }: { path: string }) {
  const [pending, start] = useTransition()
  return (
    <Button
      size="sm"
      variant="outline"
      className="w-fit"
      disabled={pending}
      onClick={() => start(() => openLater(() => adminCertificateLink(path), (e) => void toast.error(e)))}
    >
      {pending ? <Loader2 className="animate-spin" /> : <FileText />} Open certificate
    </Button>
  )
}
