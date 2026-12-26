"use client"

import { useState, useTransition } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { saveBusiness } from "@/app/(app)/settings/actions"
import { PROFILE_HOST } from "@/lib/profile"
import type { Offers } from "@/lib/offers"
import { OffersPicker } from "@/components/offers-picker"

const CURRENCIES = [["GBP", "Pound sterling (£)"], ["EUR", "Euro (€)"], ["USD", "US dollar ($)"], ["AUD", "Australian dollar"], ["CAD", "Canadian dollar"], ["NZD", "New Zealand dollar"]]

/** The page streams in, so the browser has already looked for #coaching and missed it by the time this shows. */
const scrollHere = (el: HTMLElement | null) => { if (el && location.hash === `#${el.id}`) el.scrollIntoView() }

export function BusinessForm({ initial, owner }: { initial: { name: string; handle: string; timezone: string; currency: string; coaches: Offers }; owner: boolean }) {
  const [v, setV] = useState(initial)
  const [pending, start] = useTransition()
  const zones = Intl.supportedValuesOf("timeZone")
  const dirty = JSON.stringify(v) !== JSON.stringify(initial)
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const res = await saveBusiness(v as never)
          if (res.error) toast.error(res.error)
          else toast.success("Saved")
        })
      }}
    >
      <fieldset disabled={!owner} className="grid gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="s-name">Practice name</Label>
          <Input id="s-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={80} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="s-handle">Profile address</Label>
          <div className="flex items-center rounded-lg border border-input focus-within:ring-2 focus-within:ring-ring/40">
            <span className="pl-3 text-sm text-muted-foreground">{PROFILE_HOST}/</span>
            <input id="s-handle" className="min-w-0 flex-1 bg-transparent py-1.5 pr-3 text-sm outline-none" value={v.handle} onChange={(e) => setV({ ...v, handle: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} maxLength={40} />
          </div>
          {v.handle !== initial.handle ? <p className="text-xs text-muted-foreground">Links to your old address will stop working.</p> : null}
        </div>
        <div id="coaching" ref={scrollHere} className="grid scroll-mt-32 gap-3 py-2">
          <div>
            <h3 className="text-sm font-medium">What you coach</h3>
            <p className="mt-0.5 text-sm text-pretty text-muted-foreground">You’ll only see the parts of Practice you need. Change it whenever you like: nothing is deleted, and your clients keep their plans.</p>
          </div>
          <OffersPicker value={v.coaches} onChange={(coaches) => setV({ ...v, coaches })} disabled={!owner} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="s-tz">Time zone</Label>
            <NativeSelect id="s-tz" value={v.timezone} onChange={(e) => setV({ ...v, timezone: e.target.value })}>
              {zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="s-cur">Currency</Label>
            <NativeSelect id="s-cur" value={v.currency} onChange={(e) => setV({ ...v, currency: e.target.value })}>
              {CURRENCIES.map(([c, l]) => <option key={c} value={c}>{l}</option>)}
            </NativeSelect>
          </div>
        </div>
      </fieldset>
      {owner ? (
        <div>
          <Button type="submit" disabled={!dirty || pending || !v.coaches.length}>{pending ? <Loader2 className="animate-spin" /> : null} Save changes</Button>
        </div>
      ) : <p className="text-sm text-muted-foreground">Only the owner can change these.</p>}
    </form>
  )
}
