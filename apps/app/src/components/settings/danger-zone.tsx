"use client"

import { useState, useTransition } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { deleteAccount, disconnect } from "@/app/(app)/settings/actions"

export function DeleteAccount({ handle }: { handle: string }) {
  const [text, setText] = useState("")
  const [pending, start] = useTransition()
  return (
    <Dialog>
      <DialogTrigger asChild><Button variant="destructive">Delete practice</Button></DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete your practice?</DialogTitle>
          <DialogDescription>
            This permanently deletes every client, plan, check-in, message and payment record in Practice, and your account. It can&apos;t be undone.
            Export your data first if you want a copy. Your Stripe account and Google Calendar are not affected.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="del-confirm">Type <span className="font-mono">{handle}</span> to confirm</Label>
          <Input id="del-confirm" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
        </div>
        <DialogFooter>
          <Button
            variant="destructive"
            disabled={text.trim().toLowerCase() !== handle || pending}
            onClick={() => start(async () => {
              const res = await deleteAccount(text)
              if (res?.error) toast.error(res.error)
            })}
          >
            {pending ? <Loader2 className="animate-spin" /> : null} Delete everything
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function DisconnectButton({ provider, label }: { provider: string; label: string }) {
  const [pending, start] = useTransition()
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() => { if (confirm(provider === "google" ? "Disconnect Google Calendar? Events that came from Google Calendar leave Practice, except ones you've added a client or notes to. Your Google Calendar stays as it is." : `Disconnect ${label}?`)) start(async () => { await disconnect(provider); toast.success(`${label} disconnected`) }) }}
    >
      Disconnect
    </Button>
  )
}
