"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { ArrowRight, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { savePaymentNote } from "@/app/(app)/billing/actions"
import { PayPreview, sampleRequest } from "@/components/pay/pay-preview"
import { EditorWithPreview } from "@/components/profile/editor-with-preview"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { BankDetails } from "@/lib/banks"
import { MAX_PAYMENT_NOTE, type PayPractice } from "@/lib/pay"

/** Billing → Payment methods: how clients can pay and a note to them, beside the page they'll see. */
export function PaymentMethods({ practice, currency, card, bank, owner, children }: {
  practice: PayPractice; currency: string; card: boolean; bank: BankDetails | null; owner: boolean
  /** Stripe, bank transfers and other payments. */
  children: React.ReactNode
}) {
  const [saved, setSaved] = useState(practice.note ?? "")
  const [note, setNote] = useState(saved)
  const [pending, start] = useTransition()
  const dirty = note.trim() !== saved

  return (
    <EditorWithPreview
      editor={
        <div className="grid gap-6">
          {children}
          <form className="grid gap-2.5" onSubmit={(e) => {
            e.preventDefault()
            start(async () => {
              const res = await savePaymentNote(note)
              if (res.error) { toast.error(res.error); return }
              setSaved(note.trim())
              setNote(note.trim())
              toast.success("Note saved")
            })
          }}>
            <div>
              <Label htmlFor="pay-note">Note to clients <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <p className="mt-0.5 text-sm text-muted-foreground">Shown on every payment page.</p>
            </div>
            <Textarea id="pay-note" className="min-h-16" maxLength={MAX_PAYMENT_NOTE} disabled={!owner} placeholder="Payment is due before your first session." value={note} onChange={(e) => setNote(e.target.value)} />
            {dirty ? (
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : null} Save</Button>
                <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setNote(saved)}>Discard</Button>
              </div>
            ) : null}
          </form>
          <p className="border-t border-hairline pt-5 text-sm text-muted-foreground">
            This is how clients pay you. The card you pay for Practice with is separate, in{" "}
            <Link href="/settings?tab=subscription" className="underline underline-offset-2">Settings → Subscription</Link>.
          </p>
        </div>
      }
      preview={
        <div className="flex h-full flex-col gap-3">
          <PayPreview className="h-auto min-h-0 flex-1" request={sampleRequest({ ...practice, note: note.trim() || null }, currency, { card, bank })} />
          <p className="px-1 text-sm text-muted-foreground">
            {card || bank ? "" : "An example, until you’ve set up a way to be paid. "}
            Uses your profile’s design. <Link href="/profile?tab=design" className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-2 hover:underline">Edit design <ArrowRight className="size-3.5" /></Link>
          </p>
        </div>
      }
    />
  )
}
