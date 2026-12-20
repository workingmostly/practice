"use client"

import { useState, useTransition } from "react"
import { ArrowUpRight, BadgeCheck, CircleCheck, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { reviewIdentity } from "@/app/(app)/admin/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { IdentityReview } from "@/lib/data/admin"
import { formatDay } from "@/lib/format"
import { PROFILE_HOST } from "@/lib/profile"
import { EmptyState } from "@/components/empty-state"

/** Practices asking for the Verified tick, oldest first, then recent decisions. */
export function IdentityReviews({ list }: { list: IdentityReview[] }) {
  const pending = list.filter((c) => c.status === "pending")
  const done = list.filter((c) => c.status !== "pending")
  return (
    <div className="grid gap-4">
      {pending.length ? (
        <ul className="grid gap-3">{pending.map((c) => <PendingRow key={c.workspaceId} c={c} />)}</ul>
      ) : (
        <EmptyState icon={CircleCheck} title="Nothing waiting to be checked" size="compact" className="rounded-lg border border-dashed border-hairline" />
      )}
      {done.length ? (
        <div>
          <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Recent decisions</h3>
          <ul className="mt-1 divide-y divide-hairline">{done.map((c) => <DoneRow key={c.workspaceId} c={c} />)}</ul>
        </div>
      ) : null}
    </div>
  )
}

function PendingRow({ c }: { c: IdentityReview }) {
  const [note, setNote] = useState("")
  const [pending, start] = useTransition()
  const decide = (decision: "verified" | "rejected") =>
    start(async () => {
      const res = await reviewIdentity({ workspaceId: c.workspaceId, decision, note: note.trim() || null, handle: c.handle })
      if (res.error) toast.error(res.error)
      else toast.success(decision === "verified" ? "Marked verified" : "Sent back to the coach")
    })

  return (
    <li className="grid gap-3 rounded-lg border border-hairline p-3">
      <Details c={c} />
      <div className="grid gap-1.5 text-sm">
        <div className="text-xs font-medium text-muted-foreground">What they told us</div>
        <p className="rounded-md bg-muted px-3 py-2 whitespace-pre-line">{c.evidence}</p>
        {c.links.length ? (
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {c.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-medium hover:underline">
                {l.label} <ArrowUpRight className="size-3.5" />
              </a>
            ))}
          </div>
        ) : null}
        <p className="text-xs text-muted-foreground">
          {c.verifiedQualifications ? `${c.verifiedQualifications} verified qualification${c.verifiedQualifications === 1 ? "" : "s"}. ` : "No verified qualifications. "}
          Check the practice is real and that it’s run by the account owner: the name on their site or social accounts, or on a register, should match.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (the coach sees it if you reject)" maxLength={500} className="h-8 min-w-48 flex-1" />
        <Button size="sm" disabled={pending} onClick={() => decide("verified")}>Verify</Button>
        <Button size="sm" variant="outline" disabled={pending} onClick={() => decide("rejected")}>
          {pending ? <Loader2 className="animate-spin" /> : null} Reject
        </Button>
      </div>
    </li>
  )
}

function DoneRow({ c }: { c: IdentityReview }) {
  const [pending, start] = useTransition()
  return (
    <li className="flex flex-wrap items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1"><Details c={c} compact /></div>
      <div className="text-right text-xs text-muted-foreground">
        <div className={c.status === "verified" ? "inline-flex items-center gap-1 font-medium text-success" : "font-medium text-foreground"}>
          {c.status === "verified" ? <><BadgeCheck className="size-3.5" /> Verified</> : c.status === "rejected" ? "Rejected" : "Taken back"}
        </div>
        <div>{c.reviewer ?? "An admin"}{c.reviewedAt ? ` · ${formatDay(c.reviewedAt)}` : ""}</div>
        {c.note ? <div className="max-w-64 truncate" title={c.note}>“{c.note}”</div> : null}
      </div>
      {c.status === "verified" ? (
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => start(async () => {
            const res = await reviewIdentity({ workspaceId: c.workspaceId, decision: "unverified", note: null, handle: c.handle })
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

function Details({ c, compact = false }: { c: IdentityReview; compact?: boolean }) {
  return (
    <div className="min-w-0 text-sm">
      <div className="font-medium">{c.practice}</div>
      <div className="text-muted-foreground">
        {[c.ownerName, c.ownerEmail].filter(Boolean).join(" · ")}
        {!compact ? ` · joined ${formatDay(c.joinedAt)}` : ""}
      </div>
      <div className="text-xs text-muted-foreground">
        <a href={`/p/${c.handle}`} target="_blank" rel="noreferrer" className="hover:text-foreground hover:underline">{PROFILE_HOST}/{c.handle}</a>
        {c.requestedAt && !compact ? ` · asked ${formatDay(c.requestedAt)}` : ""}
      </div>
    </div>
  )
}
