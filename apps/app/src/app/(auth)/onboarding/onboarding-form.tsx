"use client"

import { useActionState, useEffect, useState } from "react"
import { Check, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toHandle } from "@/lib/handle"
import type { Offers } from "@/lib/offers"
import { OffersPicker } from "@/components/offers-picker"
import { checkHandle, createWorkspace } from "./actions"

export function OnboardingForm({ suggestedName }: { suggestedName: string }) {
  const [name, setName] = useState(suggestedName)
  const [handle, setHandle] = useState(toHandle(suggestedName))
  const [handleTouched, setHandleTouched] = useState(false)
  const [offers, setOffers] = useState<Offers>("both")
  const [result, setResult] = useState<{ handle: string; ok: boolean; message: string | null } | null>(null)
  // Only trust a result for the handle currently typed.
  const check = handle && result?.handle === handle ? result : null
  const [state, action, pending] = useActionState(createWorkspace, null)

  useEffect(() => {
    if (!handle) return
    const t = setTimeout(() => checkHandle(handle).then((r) => setResult({ handle, ...r })), 350)
    return () => clearTimeout(t)
  }, [handle])

  return (
    <div className="rounded-2xl bg-card p-7 shadow-pane sm:p-8">
      <h1 className="text-xl font-semibold">Set up your practice</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">You can change all of these later in Settings.</p>

      <form action={action} className="mt-6 grid gap-5">
        <div className="grid gap-2">
          <Label htmlFor="name">Practice name</Label>
          <Input
            id="name"
            name="name"
            required
            autoFocus
            maxLength={80}
            placeholder="Jess Carter"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              if (!handleTouched) setHandle(toHandle(e.target.value))
            }}
            className="h-11"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="handle">Profile address</Label>
          <div className="flex h-11 items-center rounded-lg border border-input bg-background text-sm focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
            <span className="pl-3 text-muted-foreground select-none">ourpractice.co/</span>
            <input
              id="handle"
              name="handle"
              required
              maxLength={40}
              value={handle}
              onChange={(e) => {
                setHandleTouched(true)
                setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
              }}
              className="h-full min-w-0 flex-1 bg-transparent pr-3 outline-none"
              aria-describedby="handle-help"
            />
            {check?.ok ? <Check className="mr-3 size-4 text-success" aria-label="Available" /> : null}
          </div>
          <p id="handle-help" className={`text-xs ${check && !check.ok ? "text-destructive" : "text-muted-foreground"}`}>
            {check?.message ?? "Where clients find your public profile and enquiry form."}
          </p>
        </div>
        <div className="grid gap-2">
          <Label asChild><span>What do you coach?</span></Label>
          <OffersPicker value={offers} onChange={setOffers} />
        </div>
        {state?.error ? <p role="alert" className="text-sm text-destructive">{state.error}</p> : null}
        <Button type="submit" size="lg" className="h-11" disabled={pending || !name.trim() || check?.ok === false}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Continue
        </Button>
      </form>
    </div>
  )
}
