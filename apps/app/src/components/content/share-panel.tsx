"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { Copy, UserPlus, Users, X } from "lucide-react"
import { toast } from "sonner"
import { ContactIcon } from "@/components/clients/contact-icon"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { messageHref } from "@/lib/clients"
import type { SharedPerson } from "@/lib/data/content"
import { PickDialog } from "./pick-dialog"

/** Who this is shared with, and a way to send each of them the link. */
export function SharePanel({ noun, title, sharedWith, clients, onShare, onUnshare }: {
  noun: "content" | "folder"; title: string; sharedWith: SharedPerson[]; clients: { id: string; name: string }[]
  onShare: (ids: string[]) => Promise<void>; onUnshare: (id: string) => Promise<void>
}) {
  const [picking, setPicking] = useState(false)
  const [pending, start] = useTransition()
  const has = new Set(sharedWith.map((p) => p.id))

  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="text-sm font-semibold">Shared with</h2>
        <Button size="sm" variant="outline" onClick={() => setPicking(true)}><UserPlus /> Share</Button>
      </div>
      {sharedWith.length ? (
        <>
          <ul className="divide-y divide-hairline rounded-xl border border-hairline">
            {sharedWith.map((p) => {
              const first = p.name.split(" ")[0]
              const message = messageHref(p, title, `Hi ${first}, here's ${title}: ${p.link}`)
              return (
                <li key={p.id} className="flex items-center gap-1.5 px-3 py-2 text-sm">
                  <ClientAvatar name={p.name} src={p.avatar_url} className="mr-1 size-7" />
                  <Link href={`/clients?client=${p.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{p.name}</Link>
                  {message ? (
                    <Button size="xs" variant="outline" asChild>
                      <a href={message.href} target={message.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" aria-label={`Send to ${p.name} by ${message.label}`} title={`Write to ${first} by ${message.label}`}>
                        <ContactIcon method={message.method} /> Send
                      </a>
                    </Button>
                  ) : null}
                  <Button size="icon-xs" variant="ghost" aria-label={`Copy the link for ${p.name}`} title="Copy link" onClick={() => { navigator.clipboard.writeText(p.link); toast.success(noun === "folder" ? `Copied ${first}'s link` : "Link copied") }}>
                    <Copy />
                  </Button>
                  <Button
                    size="icon-xs" variant="ghost" disabled={pending} aria-label={`Stop sharing with ${p.name}`} title="Stop sharing"
                    onClick={() => start(async () => {
                      try { await onUnshare(p.id); toast.success(`No longer shared with ${first}`) } catch { toast.error("Couldn't save that. Please try again.") }
                    })}
                  >
                    <X />
                  </Button>
                </li>
              )
            })}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            {noun === "folder" ? "Each client has their own link, which stops working if you stop sharing. " : ""}Send opens a message with the link in it, for you to check and send.
          </p>
        </>
      ) : (
        <EmptyState icon={Users} title="Not shared yet" size="compact" className="max-w-none rounded-xl border border-dashed border-hairline py-6" />
      )}
      {picking ? (
        <PickDialog
          title={`Share “${title}”`} search="Search clients" verb="Share with"
          description="It appears on each client's profile here. Then send them the link."
          options={clients.filter((c) => !has.has(c.id))}
          empty={<EmptyState icon={Users} title={clients.length ? "Shared with everyone" : "No clients yet"} size="compact" className="py-5">{clients.length ? null : "Add clients first, then share this with them."}</EmptyState>}
          onPick={onShare} onClose={() => setPicking(false)}
        />
      ) : null}
    </section>
  )
}
