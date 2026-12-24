"use client"

import { Copy, Link2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { messageHref, type ContactDetails } from "@/lib/clients"
import { ContactIcon } from "./contact-icon"

/** Copies one of a client's private links. `what` is "waiver" or "plan". */
export async function copyLink(first: string, what: string, link: string) {
  try {
    await navigator.clipboard.writeText(link)
    toast.success(`Copied ${first}’s ${what} link`)
  } catch {
    toast.error("Couldn't copy the link. Please try again.")
  }
}

/** Sends a client one of their links the way they like to be contacted. The coach reads the message and presses send. */
export function SendLink({ client, what, subject, text, link }: { client: ContactDetails & { name: string }; what: string; subject: string; text: string; link: string }) {
  const first = client.name.split(" ")[0]
  const message = messageHref(client, subject, text)
  const copy = () => copyLink(first, what, link)
  if (!message) return <Button size="sm" variant="outline" onClick={copy}><Link2 /> Copy link</Button>
  return (
    <>
      <Button size="sm" variant="outline" asChild>
        <a href={message.href} target={message.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
          <ContactIcon method={message.method} /> Send {message.method === "whatsapp" ? "on" : "by"} {message.label}
        </a>
      </Button>
      <Button size="icon-sm" variant="ghost" aria-label={`Copy ${first}’s ${what} link`} title="Copy link" onClick={copy}><Copy /></Button>
    </>
  )
}
