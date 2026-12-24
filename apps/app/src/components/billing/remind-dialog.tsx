"use client"

import { useState, useTransition } from "react"
import { Copy } from "lucide-react"
import { toast } from "sonner"
import { markReminded } from "@/app/(app)/billing/actions"
import { ContactIcon } from "@/components/clients/contact-icon"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { messageHref } from "@/lib/clients"
import type { Reminder } from "@/lib/reminders"

/** Opens the reminder. Its icon is how it'll go: WhatsApp, email or a text. */
export function RemindButton({ reminder, onClick }: { reminder: Reminder; onClick: () => void }) {
  return (
    <Button size="sm" variant="outline" onClick={onClick}>
      <ContactIcon method={messageHref(reminder.client, reminder.subject, reminder.text)?.method} /> Send reminder
    </Button>
  )
}

/** A reminder about an unpaid request, ready to change and send the way the client likes to be contacted. */
export function RemindDialog({ reminder, onClose }: { reminder: Reminder; onClose: () => void }) {
  const [text, setText] = useState(reminder.text)
  const [, start] = useTransition()
  const first = reminder.client.name.split(" ")[0]
  const message = messageHref(reminder.client, reminder.subject, text)
  // The link has to open before the dialog goes, so it closes once the reminder is noted.
  const done = () => start(async () => { await markReminded(reminder.invoiceId); onClose() })
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success("Reminder copied")
      done()
    } catch {
      toast.error("Couldn't copy the reminder. Please try again.")
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Send {first} a reminder</DialogTitle>
          <DialogDescription>
            {message ? `Opens in ${message.method === "whatsapp" ? "WhatsApp" : message.method === "email" ? "your email" : "your messages"}, for you to send.` : `Copy this and send it to ${first}.`}
            {reminder.last ? ` ${reminder.last}.` : ""}
          </DialogDescription>
        </DialogHeader>
        <Textarea aria-label="Reminder" value={text} onChange={(e) => setText(e.target.value)} className="min-h-32" />
        <DialogFooter>
          <Button variant={message ? "outline" : "default"} disabled={!text.trim()} onClick={copy}><Copy /> Copy</Button>
          {message ? (
            <Button asChild>
              <a href={message.href} target={message.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" onClick={done}>
                <ContactIcon method={message.method} /> Send {message.method === "whatsapp" ? "on" : "by"} {message.label}
              </a>
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
