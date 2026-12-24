"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { Copy, ExternalLink, Link2, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { markReviewed } from "@/app/(app)/settings/waiver-actions"
import { ContactIcon } from "@/components/clients/contact-icon"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { messageHref } from "@/lib/clients"
import type { ClientDetail } from "@/lib/data/clients"
import { waiverMessage, type Answer } from "@/lib/waivers"

/** On a client's Overview: whether they've signed, anything to talk through, and their link. */
export function ClientWaiver({ detail }: { detail: ClientDetail }) {
  const { client, waiver, timezone } = detail
  const [open, setOpen] = useState(false)
  const first = client.name.split(" ")[0]
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: timezone })

  if (!waiver.ready) {
    return (
      <Row title="No waiver yet" sub={`Choose what ${first} and your other clients sign before they start.`}>
        <Button size="sm" variant="outline" asChild><Link href="/settings?tab=waiver">Set up</Link></Button>
      </Row>
    )
  }

  const latest = waiver.latest
  // Worked out on the server, which knows the time.
  const state = waiver.state
  const flagged = latest?.answers?.filter((a) => a.yes).length ?? 0
  // Written for them, the way they like to be contacted. The coach reads it and presses send.
  const message = messageHref(client, "Your waiver", waiverMessage(first, waiver.link, Boolean(latest)))
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(waiver.link)
      toast.success(`Copied ${first}’s waiver link`)
    } catch {
      toast.error("Couldn't copy the link. Please try again.")
    }
  }
  const send = (
    <>
      {message ? (
        <>
          <Button size="sm" variant="outline" asChild>
            <a href={message.href} target={message.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
              <ContactIcon method={message.method} /> Send {message.method === "whatsapp" ? "on" : "by"} {message.label}
            </a>
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label={`Copy ${first}’s waiver link`} title="Copy link" onClick={copy}><Copy /></Button>
        </>
      ) : <Button size="sm" variant="outline" onClick={copy}><Link2 /> Copy link</Button>}
      <Button size="icon-sm" variant="ghost" asChild><a href={waiver.link} target="_blank" rel="noreferrer" aria-label="Open their waiver" title="Open it here, for them to sign on your phone"><ExternalLink /></a></Button>
    </>
  )
  if (!latest) return <Row title="Not signed" sub={`Send it to ${first}, or open it for them to sign on your phone.`}>{send}</Row>

  const text = {
    review: latest.health === "talk" ? `${first} would rather talk about their health` : latest.health === "withdrawn" ? `${first} withdrew their health answers` : `${flagged} health ${flagged === 1 ? "answer" : "answers"} to talk through`,
    due: "Due an update",
    signed: "Signed",
    unsigned: "Not signed",
  }[state]

  return (
    <>
      <Row title={text} mark={state === "review"} sub={state === "due" ? `Last signed ${day(latest.signed_at)}. Health can change, so ask again once a year.` : `Signed ${day(latest.signed_at)}`}>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>{state === "review" ? "Review" : "View"}</Button>
        {state === "due" ? send : null}
      </Row>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{client.name}’s waiver</DialogTitle>
            <DialogDescription>Signed by {latest.signer_name}{latest.signed_as === "guardian" ? ", their parent or guardian," : ""} on {day(latest.signed_at)}</DialogDescription>
          </DialogHeader>
          <Record latest={latest} first={first} reviewed={latest.reviewed_at ? day(latest.reviewed_at) : null} />
          <div className="flex flex-wrap items-center gap-2">
            {state === "review" ? <Reviewed id={latest.id} /> : null}
            {send}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

type Latest = NonNullable<ClientDetail["waiver"]["latest"]>

function Record({ latest, first, reviewed }: { latest: Latest; first: string; reviewed: string | null }) {
  const yes = latest.answers?.filter((a) => a.yes) ?? [], no = latest.answers?.filter((a) => !a.yes) ?? []
  return (
    <div className="grid gap-5 text-sm">
      {latest.health === "talk" ? <p className="rounded-lg bg-muted/60 px-3.5 py-3">{first} chose not to write their answers down. Talk about their health before you train them.</p> : null}
      {latest.health === "withdrawn" ? <p className="rounded-lg bg-muted/60 px-3.5 py-3">{first} withdrew consent, so their answers are deleted. Delete any health notes you’ve kept too, and talk to them before you train them again.</p> : null}
      {latest.answers ? (
        <section>
          <h3 className="font-semibold">Health</h3>
          {yes.length ? <ul className="mt-2 divide-y divide-hairline rounded-lg border border-hairline">{yes.map((a) => <Said key={a.id} a={a} />)}</ul> : null}
          {no.length ? <details className="mt-2"><summary className="cursor-pointer text-muted-foreground">{yes.length ? `No to the other ${no.length}` : `No to all ${no.length} questions`}</summary><ul className="mt-2 grid gap-1.5 text-muted-foreground">{no.map((a) => <li key={a.id}>{a.text}</li>)}</ul></details> : null}
        </section>
      ) : null}
      {reviewed ? <p className="text-muted-foreground">You marked this as talked through on {reviewed}.</p> : null}
      {latest.emergency_name || latest.emergency_phone ? (
        <section>
          <h3 className="font-semibold">Emergency contact</h3>
          <p className="mt-1">{[latest.emergency_name, latest.emergency_phone].filter(Boolean).join(" · ")}</p>
        </section>
      ) : null}
      <details>
        <summary className="cursor-pointer font-semibold">What they agreed to</summary>
        <div className="mt-2 grid gap-3 text-muted-foreground">
          <p className="whitespace-pre-line">{latest.document.agreement}</p>
          <p>{latest.document.rights}</p>
          <p>{latest.document.party}</p>
          {latest.document.consent ? <p>{latest.document.consent}</p> : null}
        </div>
      </details>
    </div>
  )
}

function Said({ a }: { a: Answer }) {
  return <li className="px-3.5 py-2.5"><p className="text-muted-foreground">{a.text}</p><p className="mt-0.5 font-medium whitespace-pre-line">{a.detail ?? "Yes"}</p></li>
}

function Reviewed({ id }: { id: string }) {
  const [pending, start] = useTransition()
  return (
    <Button size="sm" disabled={pending} onClick={() => start(async () => {
      const res = await markReviewed(id)
      if (res.error) toast.error(res.error)
    })}>{pending ? <Loader2 className="animate-spin" /> : null} We’ve talked it through</Button>
  )
}

function Row({ title, sub, mark, children }: { title: string; sub: string; mark?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-hairline px-3.5 py-2.5 text-sm">
      <div className="min-w-48 flex-1">
        <p className="font-medium">{mark ? <span className="mr-2 inline-block size-2 rounded-full bg-brand align-middle" /> : null}{title}</p>
        <p className="text-xs text-muted-foreground">{sub}</p>
      </div>
      <div className="flex items-center gap-1.5">{children}</div>
    </div>
  )
}
