"use client"

import { useEffect, useState, useTransition } from "react"
import { Check, Copy, ExternalLink, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { checkDomain, connectDomain, disconnectDomain } from "@/app/(app)/profile/domain-actions"
import { askPlan } from "@/components/plan/plan-gate"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { DomainStatus, OwnDomain } from "@/lib/domains"
import type { Plan } from "@/lib/plan"

const FAILED = "Something went wrong. Check your connection and try again."

/** Opens the domain window, or offers Pro first. */
export function askDomain(plan: Plan, domain: OwnDomain | null, open: () => void) {
  if (plan.live || domain) return open()
  askPlan({
    gate: plan.over ? { kind: "upgrade", active: plan.active, adding: 0, free: plan.free } : { kind: "add", active: plan.active, adding: 0, free: plan.free, reserved: 0, live: false, nextBill: null },
    go: open,
  })
}

/** The profile's own domain, beside hiding "Powered by Practice": both make the page theirs, and both are Pro. */
export function OwnDomainRow({ domain, plan, onOpen }: { domain: OwnDomain | null; plan: Plan; onOpen: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0 text-sm">
        <span className="font-medium">Your own domain</span>
        {domain ? null : plan.live ? <span className="text-muted-foreground"> · Like jesscarter.com</span> : <span className="text-muted-foreground"> · Use one with Pro</span>}
        {domain ? (
          <span className="mt-1 flex flex-wrap items-center gap-2 text-muted-foreground">
            <span className="truncate">{domain.domain}</span>
            <StatusBadge on={domain.live && plan.live}>{!plan.live ? "Off without Pro" : domain.live ? "Connected" : "Not finished"}</StatusBadge>
          </span>
        ) : null}
      </div>
      {plan.owner ? <Button size="sm" variant="outline" onClick={onOpen}>{domain ? (domain.live ? "Manage" : "Finish") : "Connect"}</Button> : null}
    </div>
  )
}

export function OwnDomainDialog({ open, onOpenChange, domain, onChange }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  domain: OwnDomain | null
  onChange: (domain: OwnDomain | null) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">{open ? <Steps domain={domain} onChange={onChange} close={() => onOpenChange(false)} /> : null}</DialogContent>
    </Dialog>
  )
}

function Steps({ domain, onChange, close }: { domain: OwnDomain | null; onChange: (d: OwnDomain | null) => void; close: () => void }) {
  const [status, setStatus] = useState<DomainStatus | null>(null)
  const [typed, setTyped] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const [removing, setRemoving] = useState(false)

  const take = (res: Awaited<ReturnType<typeof checkDomain>>) => {
    if ("error" in res) return setError(res.error)
    setError(null)
    setStatus(res.status)
    onChange(res.status ? { domain: res.status.domain, live: res.status.live } : null)
  }

  // Looks again while they add the records, so it says when it works without being asked.
  const waiting = Boolean(domain) && !status?.live
  useEffect(() => {
    if (!waiting) return
    let on = true
    const look = () => checkDomain().then((r) => { if (on) take(r) }, () => { if (on) setError(FAILED) })
    void look()
    const timer = setInterval(look, 15_000)
    return () => { on = false; clearInterval(timer) }
    // `take` only sets state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting])

  const disconnect = () => start(async () => {
    const res = await disconnectDomain().catch(() => ({ error: FAILED }))
    if ("error" in res) return setError(res.error)
    onChange(null)
    close()
    toast.success("Domain disconnected", { description: "Remove its DNS records too, where you bought it." })
  })

  if (!domain) {
    return (
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); start(async () => take(await connectDomain(typed).catch(() => ({ error: FAILED })))) }}>
        <DialogHeader>
          <DialogTitle>Use your own domain</DialogTitle>
          <DialogDescription>Your profile will open at your address. You need to own the domain already.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="own-domain">Domain</Label>
          <Input id="own-domain" value={typed} onChange={(e) => { setTyped(e.target.value); setError(null) }} placeholder="jesscarter.com" autoComplete="off" autoCapitalize="none" spellCheck={false} inputMode="url" aria-invalid={Boolean(error)} />
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : <p className="text-sm text-muted-foreground">If it already has a website or shop on it, use something like coach.jesscarter.com instead.</p>}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={close}>Cancel</Button>
          <Button type="submit" disabled={pending || !typed.trim()}>{pending ? <Loader2 className="animate-spin" /> : null} Continue</Button>
        </DialogFooter>
      </form>
    )
  }

  const live = status?.live ?? domain.live
  return (
    <div className="grid min-w-0 gap-4">
      <DialogHeader>
        <DialogTitle className="flex flex-wrap items-center gap-2">{domain.domain} <StatusBadge on={live}>{live ? "Connected" : "Waiting for DNS"}</StatusBadge></DialogTitle>
        <DialogDescription>
          {live ? "Your profile opens here. Your ourpractice.co address still works too." : "Add these DNS records where you bought the domain, such as GoDaddy, Namecheap or Cloudflare."}
        </DialogDescription>
      </DialogHeader>
      {live ? null : status ? (
        <>
          <ul className="divide-y divide-hairline rounded-xl border border-hairline text-sm">
            {status.records.map((r) => (
              <li key={r.type + r.name + r.value} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 px-4 py-3">
                <span className="text-muted-foreground">Type</span><span className="font-medium">{r.type}</span>
                <span className="text-muted-foreground">Name</span><CopyText text={r.name} />
                <span className="text-muted-foreground">Value</span><CopyText text={r.value} />
              </li>
            ))}
          </ul>
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Loader2 aria-hidden className="mt-0.5 size-4 shrink-0 animate-spin" />
            Checking every few seconds. It often takes minutes, but can take a day. You can close this and come back.
          </p>
          <p className="text-sm text-muted-foreground">Remove any other A, AAAA or CNAME records with the same names. Leave the ones for your email (MX).</p>
        </>
      ) : error ? null : <Loader2 aria-label="Loading your DNS records" className="mx-auto my-8 size-5 animate-spin text-muted-foreground" />}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {removing ? <p className="text-sm">Disconnect {domain.domain}? Links to it will stop working.</p> : null}
      <DialogFooter className="sm:justify-between">
        {removing ? (
          <>
            <Button variant="ghost" disabled={pending} onClick={() => setRemoving(false)}>Keep it</Button>
            <Button variant="destructive" disabled={pending} onClick={disconnect}>{pending ? <Loader2 className="animate-spin" /> : null} Disconnect</Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={() => setRemoving(true)}>Disconnect</Button>
            {live ? <Button asChild variant="outline"><a href={`https://${domain.domain}`} target="_blank" rel="noreferrer">Open <ExternalLink /></a></Button> : <Button variant="outline" onClick={close}>Close</Button>}
          </>
        )}
      </DialogFooter>
    </div>
  )
}

function CopyText({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button type="button" title="Copy" className="flex min-w-0 items-start gap-2 text-left font-mono text-[13px] hover:text-muted-foreground" onClick={async () => {
      try {
        await navigator.clipboard.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      } catch {
        toast.error("Couldn't copy that")
      }
    }}>
      <span className="min-w-0 break-all">{text}</span>
      {copied ? <Check aria-label="Copied" className="mt-0.5 size-3.5 shrink-0 text-success" /> : <Copy aria-hidden className="mt-0.5 size-3.5 shrink-0" />}
    </button>
  )
}
