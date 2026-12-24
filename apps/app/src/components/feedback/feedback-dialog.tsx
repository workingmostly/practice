"use client"

import { useEffect, useState, useTransition } from "react"
import { Loader2, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { sendFeedback } from "@/components/shell/actions"

type Kind = "feedback" | "support"
const OPEN = "practice:open-feedback"

/** Opens the feedback (or support) form from anywhere: a menu item, a button. */
export const openFeedback = (kind: Kind) => window.dispatchEvent(new CustomEvent<Kind>(OPEN, { detail: kind }))

const COPY = {
  feedback: {
    title: "Feedback",
    description: "What's working, what isn't, and what you'd like Practice to do. It goes straight to the people building it.",
    placeholder: "I'd love it if…",
    done: "Thanks. Your feedback has been sent.",
  },
  support: {
    title: "Contact support",
    description: "Tell us what you're trying to do and what's going wrong. We'll reply to the email you sign in with.",
    placeholder: "I'm trying to… but…",
    done: "Sent. We'll get back to you by email.",
  },
} as const

/** The one feedback form, mounted once in the app's layout. */
export function FeedbackHost() {
  const [kind, setKind] = useState<Kind | null>(null)
  const [message, setMessage] = useState("")
  const [pending, start] = useTransition()

  useEffect(() => {
    const open = (e: Event) => { setKind((e as CustomEvent<Kind>).detail); setMessage("") }
    window.addEventListener(OPEN, open)
    return () => window.removeEventListener(OPEN, open)
  }, [])

  const c = COPY[kind ?? "feedback"]
  const submit = () => start(async () => {
    const res = await sendFeedback(kind ?? "feedback", message, window.location.pathname)
    if (res.error) { toast.error(res.error); return }
    toast.success(c.done)
    setKind(null)
  })

  return (
    <Dialog open={kind !== null} onOpenChange={(v) => { if (!v) setKind(null) }}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={(e) => { e.preventDefault(); submit() }} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{c.title}</DialogTitle>
            <DialogDescription>{c.description}</DialogDescription>
          </DialogHeader>
          <Textarea
            autoFocus
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit() } }}
            placeholder={c.placeholder}
            maxLength={5000}
            rows={6}
            className="min-h-32"
            aria-label={c.title}
          />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setKind(null)}>Cancel</Button>
            <Button type="submit" disabled={pending || !message.trim()}>
              {pending ? <Loader2 className="animate-spin" /> : <Send />} Send
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
