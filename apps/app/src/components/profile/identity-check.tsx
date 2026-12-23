"use client"

import { useState, useTransition } from "react"
import { BadgeCheck, Clock, Loader2, TriangleAlert } from "lucide-react"
import { toast } from "sonner"
import { requestIdentityCheck, withdrawIdentityCheck } from "@/app/(app)/profile/actions"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { IdentityCheck } from "@/lib/data/profile"
import { formatDay } from "@/lib/format"

/**
 * The Verified tick by the coach's name. They ask for it here, saying how we can check the practice
 * is real and theirs; a Practice admin looks and decides. Renaming the practice takes it away.
 */
export function IdentityCheckCard({ identity, nameChanged }: { identity: IdentityCheck; nameChanged: boolean }) {
  const [evidence, setEvidence] = useState(identity.status === "rejected" ? (identity.evidence ?? "") : "")
  const [pending, start] = useTransition()

  const ask = () => start(async () => {
    const res = await requestIdentityCheck(evidence)
    if (res.error) toast.error(res.error)
    else { toast.success("Sent. We’ll check and let you know here."); setEvidence("") }
  })
  const withdraw = () => start(async () => {
    const res = await withdrawIdentityCheck()
    if (res.error) toast.error(res.error)
    else toast.success("Request withdrawn")
  })

  return (
    <section className="grid grid-cols-1 gap-3 rounded-xl border border-hairline p-4">
      <div className="-my-1 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
          Verify your practice
          <BadgeCheck className="size-4 fill-[#1d9bf0] stroke-white" aria-hidden />
        </h2>
        <Status identity={identity} />
      </div>

      {identity.status === "verified" ? (
        <>
          <p className="text-sm text-muted-foreground">
            Practice checked your practice is real and yours{identity.reviewedAt ? ` on ${formatDay(identity.reviewedAt)}` : ""}. The tick shows next to your name.
          </p>
          {nameChanged ? (
            <p className="flex gap-1.5 text-xs text-amber-700 dark:text-amber-400"><TriangleAlert className="mt-px size-3.5 shrink-0" /> Saving a new practice name removes the tick until we check again.</p>
          ) : (
            <p className="text-xs text-muted-foreground">Changing your practice name removes it until we check again.</p>
          )}
        </>
      ) : identity.status === "pending" ? (
        <>
          <p className="text-sm text-muted-foreground">
            We’re checking{identity.requestedAt ? `, since ${formatDay(identity.requestedAt)}` : ""}. You’ll see the result here, usually within a couple of working days.
          </p>
          {identity.evidence ? <p className="rounded-lg bg-muted px-3 py-2 text-sm whitespace-pre-line">{identity.evidence}</p> : null}
          <div><Button size="sm" variant="outline" disabled={pending} onClick={withdraw}>{pending ? <Loader2 className="animate-spin" /> : null} Withdraw request</Button></div>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Show visitors you’re real. Someone at Practice checks your practice exists and is run by you, then a tick appears next to your name. No ID documents needed.
          </p>
          {identity.status === "rejected" && identity.note ? (
            <p className="flex gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-500/15 dark:text-amber-300"><TriangleAlert className="mt-0.5 size-3.5 shrink-0" /> {identity.note}</p>
          ) : null}
          <div className="grid gap-1.5">
            <Label htmlFor="id-evidence">How can we check it’s you?</Label>
            <Textarea
              id="id-evidence"
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="Your website or Instagram, where you’re on a register (like CIMSPA or REPs), or a gym you coach at."
            />
            <p className="text-xs text-muted-foreground">Only Practice’s team sees this. Verified qualifications help too.</p>
          </div>
          <div>
            <Button size="sm" disabled={pending || !evidence.trim()} onClick={ask}>
              {pending ? <Loader2 className="animate-spin" /> : null} {identity.status === "rejected" ? "Ask again" : "Ask for a check"}
            </Button>
          </div>
        </>
      )}
    </section>
  )
}

function Status({ identity }: { identity: IdentityCheck }) {
  if (identity.status === "verified") return <span className="inline-flex items-center gap-1 text-xs font-medium text-success"><BadgeCheck className="size-3.5" /> Verified</span>
  if (identity.status === "pending") return <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground"><Clock className="size-3.5" /> Being checked</span>
  if (identity.status === "rejected") return <span className="text-xs font-medium text-amber-700 dark:text-amber-400">Not verified yet</span>
  return null
}
