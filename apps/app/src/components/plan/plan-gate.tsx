"use client"

import { useEffect, useState, useTransition } from "react"
import { ArrowLeft, CreditCard, Loader2, Minus, Plus, UserRound } from "lucide-react"
import { toast } from "sonner"
import { changeSeats, openPlanCard, payWithSavedCard, savedPlanCard } from "@/app/(app)/settings/plan-actions"
import { CardForm } from "@/components/pay/card-form"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { CAP_PENCE, cardName, LEAST_SEATS, MAX_SEATS, planCost, pounds, roomFor, SEAT_PENCE, type PlanGate, type SavedCard } from "@/lib/plan"
import { cn } from "@/lib/utils"
import { ClimateNote } from "./climate-note"
import { ProBadge } from "./pro-badge"
import { ProFeatures } from "./pro-features"

/** Adding seats ahead of the clients who'll fill them, or removing empty ones. */
type Seats = { kind: "add" | "remove"; active: number; adding: 0; free: number; reserved: number; live: boolean; nextBill: string | null }

type Ask = {
  gate: PlanGate | Seats
  /** Carries on with what they were doing: the card is in, or they've agreed to the price. */
  go: () => void
  /** A free way to carry on instead. */
  instead?: { label: string; run: () => void }
  /** They changed their mind. */
  back?: () => void
}
const OPEN = "practice:plan-gate"

/** Asks for a card (or a yes to a new price) before more clients become active. Works from anywhere in the app. */
export const askPlan = (ask: Ask) => window.dispatchEvent(new CustomEvent<Ask>(OPEN, { detail: ask }))

/** "Client added", and what they pay now if that changed it. */
export const planToast = (title: string, monthly?: number | null) =>
  toast.success(title, monthly == null ? undefined : { description: `From your next bill, you'll pay ${pounds(monthly)} a month.` })

const seatsOf = (n: number) => `${n} seat${n === 1 ? "" : "s"}`

/** Where they are now, and the fewest and most seats this can add (or remove). */
function limits(gate: Ask["gate"]) {
  const live = gate.kind === "confirm" || (gate.kind !== "upgrade" && gate.live)
  const room = live ? roomFor(gate.active, gate.reserved, gate.free) : gate.free
  if (gate.kind === "remove") return { live, room, min: 1, max: room - Math.max(gate.active, gate.free + LEAST_SEATS) }
  const min = Math.max(gate.active + gate.adding - room, 1)
  return { live, room, min, max: Math.max(gate.free + MAX_SEATS - room, min) }
}

function words(gate: Ask["gate"], live: boolean, min: number) {
  const each = `${pounds(SEAT_PENCE)} a month for each seat`
  if (gate.kind === "remove") return { title: "Remove empty seats", about: "Seats with a client in them stay." }
  if (live) return { title: gate.adding ? `Add seats for ${gate.adding} new clients` : "Add seats", about: `${each}. Fill them whenever you're ready.` }
  const title = !gate.adding ? "Go Pro" : gate.adding > 1 ? `Go Pro to add ${gate.adding} clients` : gate.active === 2 && gate.free === 2 ? "Go Pro to add your third client" : "Go Pro to add this client"
  return { title, about: gate.active > gate.free && !gate.adding ? `You need at least ${min} for the clients you have. ${each}.` : `Your first paid seat turns on Pro. It's ${each}.` }
}

const shortDay = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(iso))

/** When a change to the seats starts to cost something. */
export function whenBilled(nextBill: string | null | undefined, removing = false) {
  if (removing) return nextBill ? `Your bill goes down from ${shortDay(nextBill)}.` : "Your next bill will be lower."
  return nextBill ? `Nothing to pay today. New seats are free until your next bill on ${shortDay(nextBill)}.` : "Nothing to pay today."
}

/** The one place seats are bought, mounted once in the app's layout. */
export function PlanGateHost() {
  const [ask, setAsk] = useState<Ask | null>(null)
  const [step, setStep] = useState<"seats" | "saved" | "card">("seats")
  const [saved, setSaved] = useState<SavedCard | null>(null)
  const [typed, setTyped] = useState(1)
  const [pending, start] = useTransition()

  useEffect(() => {
    const open = (e: Event) => {
      const next = (e as CustomEvent<Ask>).detail
      setAsk(next)
      setStep("seats")
      setTyped(limits(next.gate).min)
    }
    window.addEventListener(OPEN, open)
    return () => window.removeEventListener(OPEN, open)
  }, [])

  if (!ask) return null
  const { gate, go, instead, back } = ask
  const { live, room, min, max } = limits(gate)
  const removing = gate.kind === "remove"
  const count = Math.min(Math.max(typed, min), max)
  const newRoom = removing ? room - count : room + count
  const clients = gate.active + gate.adding
  // With no empty seats there's nothing to hold: what they pay follows their clients, up and down.
  const reserved = newRoom > clients ? newRoom - gate.free : 0
  const cost = planCost(clients, reserved, gate.free)
  const was = live && gate.kind !== "upgrade" ? planCost(gate.active, gate.reserved, gate.free) : 0
  const { title, about } = words(gate, live, min)
  const finish = (then?: () => void) => { setAsk(null); then?.() }

  const save = () => start(async () => {
    // Bringing in clients adds their seats by itself; only ones beyond that need asking for.
    if (gate.kind !== "confirm" || reserved) {
      const res = await changeSeats(reserved)
      if (res.error) { toast.error(res.error); return }
    }
    if (gate.kind !== "confirm") planToast(`${seatsOf(count)} ${removing ? "removed" : "added"}`, cost)
    finish(go)
  })

  return (
    // Not modal: a bank's security check opens outside this dialog, and has to be clickable. So the
    // backdrop is our own, and clicking outside doesn't close it.
    <Dialog open modal={false} onOpenChange={(v) => { if (!v) finish(back) }}>
      <div aria-hidden className="fixed inset-0 z-50 bg-black/10 supports-backdrop-filter:backdrop-blur-xs" />
      {/* Focus the dialog, not the number, which would bring up a phone's keyboard. */}
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md" onInteractOutside={(e) => e.preventDefault()} onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus() }}>
        {step === "seats" ? (
          <>
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>{about}</DialogDescription>
            </DialogHeader>
            <div className="grid justify-items-center gap-5 pt-4 pb-2">
              <Picker value={typed} count={count} min={min} max={max} label={`${removing ? "empty" : "new"} seat${count === 1 ? "" : "s"}`} onChange={setTyped} />
              <People count={count} filled={removing ? 0 : clients - room} removing={removing} />
            </div>
            <div className="flex items-end justify-between gap-4 border-t border-hairline pt-4">
              <div>
                <p className="font-medium">Total each month</p>
                <p className="mt-0.5 text-muted-foreground">
                  {cost === CAP_PENCE ? "That's the most you'll ever pay, however many clients you have." : was ? `${pounds(was)} now` : `${gate.free} free seats and ${newRoom - gate.free} at ${pounds(SEAT_PENCE)} each`}
                </p>
              </div>
              <p className="text-3xl font-semibold tracking-tight tabular-nums" aria-live="polite">{pounds(cost)}</p>
            </div>
            <p className="text-xs text-muted-foreground">
              {gate.kind !== "upgrade" && live && cost !== was ? whenBilled(gate.nextBill, removing) : live ? "" : "Add or remove seats whenever you like. Cancel any time."}
            </p>
            {live ? null : (
              <div className="grid gap-2.5 border-t border-hairline pt-4">
                <p className="flex items-center gap-2 font-medium">Also in <ProBadge /></p>
                <ProFeatures />
              </div>
            )}
            <DialogFooter>
              {instead ? <Button variant="ghost" onClick={() => finish(instead.run)}>{instead.label}</Button>
                : <Button variant="ghost" onClick={() => finish(back)}>Not now</Button>}
              {live
                ? <Button disabled={pending} onClick={save}>{pending ? <Loader2 className="animate-spin" /> : null} {removing ? "Remove" : "Add"} {seatsOf(count)}</Button>
                : (
                  <Button disabled={pending} onClick={() => start(async () => {
                    setTyped(count)
                    const card = await savedPlanCard().catch(() => null)
                    setSaved(card)
                    setStep(card ? "saved" : "card")
                  })}>
                    {pending ? <Loader2 className="animate-spin" /> : null} Continue to payment
                  </Button>
                )}
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-1.5">
                <Button size="icon-sm" variant="ghost" aria-label="Back" className="-ml-1.5" onClick={() => setStep("seats")}><ArrowLeft /></Button>
                {seatsOf(count)}, {pounds(cost)} a month
              </DialogTitle>
              <DialogDescription>Room for {newRoom} clients in all.</DialogDescription>
            </DialogHeader>
            {step === "saved" && saved ? (
              <div className="grid gap-4 pt-2">
                <div className="flex items-center gap-3 rounded-xl border border-border px-4 py-3">
                  <CreditCard aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                  <span className="flex-1 font-medium">{cardName(saved)}</span>
                  <Button size="sm" variant="ghost" disabled={pending} onClick={() => setStep("card")}>Use another card</Button>
                </div>
                <Button size="lg" className="h-12 rounded-xl text-base" disabled={pending} onClick={() => start(async () => {
                  const res = await payWithSavedCard(gate.adding, reserved).catch(() => ({ state: "error" as const, error: "Something went wrong. Before trying again, reload this page to see if your payment went through." }))
                  if (res.state === "paid") finish(go)
                  else if (res.state === "error") toast.error(res.error)
                  else {
                    toast.info("That card needs entering again", { description: "Your bank didn't approve it this way. You haven't been charged." })
                    setStep("card")
                  }
                })}>
                  {pending ? <Loader2 className="animate-spin" /> : null} Pay {pounds(cost)}
                </Button>
                <p className="text-center text-xs text-muted-foreground">{pounds(cost)} today, then monthly. Cancel any time.</p>
              </div>
            ) : <CardForm
              open={() => openPlanCard(gate.adding, reserved)}
              inApp
              note={`${pounds(cost)} today, then monthly. Your card is saved for next time.`}
              onDone={(d) => {
                if (d === "processing") {
                  toast.info("Your payment is still going through", { description: "Try again in a minute or two. You won't be charged twice." })
                  finish(back)
                } else finish(go)
              }}
            />}
            <ClimateNote />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** The number of seats, the biggest thing in the dialog. */
function Picker({ value, count, min, max, label, onChange }: { value: number; count: number; min: number; max: number; label: string; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-5">
      <Button type="button" size="icon" variant="outline" className="size-11 rounded-full" aria-label="One fewer" disabled={count <= min} onClick={() => onChange(count - 1)}><Minus /></Button>
      <label className="grid justify-items-center">
        <input
          type="number" inputMode="numeric" min={min} max={max} value={value || ""}
          // Free to type through a number that's too low, like the 1 of 12; put right on leaving.
          onChange={(e) => onChange(Math.min(Math.max(Math.floor(Number(e.target.value)) || 0, 0), max))}
          onBlur={() => onChange(count)}
          className="w-28 [appearance:textfield] rounded-lg bg-transparent text-center text-6xl leading-none font-semibold tracking-tight tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-inner-spin-button]:appearance-none"
        />
        <span className="mt-1.5 text-muted-foreground">{label}</span>
      </label>
      <Button type="button" size="icon" variant="outline" className="size-11 rounded-full" aria-label="One more" disabled={count >= max} onClick={() => onChange(count + 1)}><Plus /></Button>
    </div>
  )
}

/** The seats being added, as people: solid for clients coming in now, dashed for seats still to fill. */
function People({ count, filled, removing }: { count: number; filled: number; removing: boolean }) {
  const most = 8
  const shown = count > most ? most - 1 : count
  return (
    <div aria-hidden className="flex h-9 items-center gap-1.5">
      {Array.from({ length: shown }, (_, i) => (
        <span
          key={i}
          className={cn(
            "grid size-9 place-items-center rounded-full motion-safe:animate-in motion-safe:duration-200 motion-safe:zoom-in-75",
            removing ? "border border-dashed border-border text-subtle" : i < filled ? "bg-brand text-white" : "border border-dashed border-brand/60 bg-brand/10 text-brand",
          )}
        >
          <UserRound className="size-4" />
        </span>
      ))}
      {count > shown ? <span className={cn("px-1 text-sm font-medium tabular-nums", removing ? "text-muted-foreground" : "text-brand")}>+{count - shown}</span> : null}
    </div>
  )
}
