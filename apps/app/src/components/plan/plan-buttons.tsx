"use client"

import { useState, useTransition } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { changePlanEnding, openPlanPortal } from "@/app/(app)/settings/plan-actions"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { type Plan } from "@/lib/plan"
import { askPlan } from "./plan-gate"

/** Adds seats, or on the free plan, goes Pro. When they have more clients than free seats, it starts at the number they need. */
export function AddSeatsButton({ plan }: { plan: Pick<Plan, "active" | "free" | "reserved" | "live" | "over" | "renewsOn"> }) {
  const { active, free, reserved, live, over, renewsOn } = plan
  return (
    <Button size="sm" onClick={() => askPlan({
      gate: over ? { kind: "upgrade", active, adding: 0, free } : { kind: "add", active, adding: 0, free, reserved, live, nextBill: renewsOn },
      go: () => { if (!live) toast.success("You're on Pro", { description: "Your seats are ready to fill." }) },
    })}>
      {live ? "Add seats" : "Go Pro"}
    </Button>
  )
}

export function RemoveSeatsButton({ plan: { active, free, reserved, renewsOn } }: { plan: Pick<Plan, "active" | "free" | "reserved" | "renewsOn"> }) {
  return <Button size="sm" variant="ghost" onClick={() => askPlan({ gate: { kind: "remove", active, adding: 0, free, reserved, live: true, nextBill: renewsOn }, go: () => {} })}>Remove empty seats</Button>
}

/** Opens Stripe's page for the card and billing details. */
export function PortalButton({ card = false, saved = true, primary }: { card?: boolean; /** Whether there's a card to change, or one to add. */ saved?: boolean; primary?: boolean }) {
  const [pending, start] = useTransition()
  return (
    <Button size="sm" variant={primary ? "default" : card ? "outline" : "ghost"} disabled={pending} onClick={() => start(async () => { const r = await openPlanPortal(card); if (r?.error) toast.error(r.error) })}>
      {pending ? <Loader2 className="animate-spin" /> : null}{!card ? "Billing details" : saved ? "Change card" : "Add card"}
    </Button>
  )
}

export function CancelPlan({ active, free, until }: { active: number; free: number; until: string }) {
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()
  const extra = active - free
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="ghost">Cancel subscription</Button></DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel Pro?</DialogTitle>
          <DialogDescription>You keep Pro until {until}, and won&apos;t be charged again. After that your AI assistants stop, and your profile shows “Powered by Practice”. Nothing is deleted.</DialogDescription>
        </DialogHeader>
        {extra > 0 ? (
          <p className="text-sm">
            You have {active} active clients, and {free} free seats. After {until} you won&apos;t be able to add or reactivate clients until
            you have fewer than {free} active, or go Pro again.
          </p>
        ) : null}
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Keep it</Button>
          <Button variant="destructive" disabled={pending} onClick={() => start(async () => {
            const r = await changePlanEnding(true)
            if (r.error) { toast.error(r.error); return }
            toast.success(`Your subscription ends on ${until}`)
            setOpen(false)
          })}>
            {pending ? <Loader2 className="animate-spin" /> : null} Cancel subscription
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function KeepPlan() {
  const [pending, start] = useTransition()
  return (
    <Button size="sm" disabled={pending} onClick={() => start(async () => {
      const r = await changePlanEnding(false)
      if (r.error) toast.error(r.error)
      else toast.success("Your subscription carries on")
    })}>
      {pending ? <Loader2 className="animate-spin" /> : null} Keep it
    </Button>
  )
}
