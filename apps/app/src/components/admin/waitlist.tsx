"use client"

import { useState, useTransition } from "react"
import { Copy, Loader2, MoreHorizontal, Plus, Send, Trash2, Undo2, Users } from "lucide-react"
import { toast } from "sonner"
import { invite, removeFromWaitlist, uninvite } from "@/app/(app)/admin/actions"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import type { WaitlistEntry } from "@/lib/data/admin"
import { formatDay } from "@/lib/format"
import { INVITE_PATH } from "@/lib/invite"
import { cn } from "@/lib/utils"
import { EmptyState } from "@/components/empty-state"

const message = () =>
  `You’re invited to Practice! Create your account at https://app.ourpractice.co${INVITE_PATH} with this email address. Google or email both work, and it takes a few minutes to set up.`

const copyInvite = () => navigator.clipboard.writeText(message()).then(() => toast.success("Invite message copied"))

/** Lets someone in and says whether they've been emailed. Returns what went wrong, if it did. */
async function sendInvite(email: string) {
  const res = await invite(email)
  if (res.error) return res.error
  if (res.emailed) toast.success(`Invite sent to ${email}`)
  else toast.warning("They can sign up, but the email didn’t send", {
    description: "Try again, or send them the invite message yourself.",
    action: { label: "Copy invite", onClick: () => void copyInvite() },
  })
}

/** Invite someone by email, whether or not they're on the waitlist. In the page's top bar, like Add client. */
export function InviteCoach() {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); setError(null) }}>
      <DialogTrigger asChild><Button size="sm"><Plus /> Invite a coach</Button></DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            setError(null)
            start(async () => {
              const problem = await sendInvite(email.trim().toLowerCase())
              if (problem) return setError(problem)
              setEmail("")
              setOpen(false)
            })
          }}
        >
          <DialogHeader>
            <DialogTitle>Invite a coach</DialogTitle>
            <DialogDescription>We’ll email them a link to create their account.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Input type="email" required autoFocus placeholder="coach@example.com" aria-label="Email address to invite" value={email} onChange={(e) => setEmail(e.target.value)} className="h-9" />
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <Send />} Send invite</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const STATUS = {
  waiting: { label: "Waiting", className: "bg-muted text-muted-foreground" },
  invited: { label: "Invited", className: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300" },
} as const

/** People still waiting, then those invited who haven't signed up. Once they do, they're in Accounts instead. */
export function Invites({ entries }: { entries: WaitlistEntry[] }) {
  if (!entries.length) {
    return <EmptyState icon={Users} title="Nobody waiting">People who join the waitlist on the website show up here, and anyone you’ve invited until they sign up.</EmptyState>
  }
  return <ul className="divide-y divide-hairline border-b border-hairline">{entries.map((e) => <Row key={e.email} entry={e} />)}</ul>
}

function Row({ entry: e }: { entry: WaitlistEntry }) {
  const [pending, start] = useTransition()
  const status = e.invitedAt ? "invited" : "waiting"
  const act = (fn: (email: string) => Promise<{ error?: string }>, done: string) =>
    start(async () => {
      const res = await fn(e.email)
      if (res.error) toast.error(res.error)
      else toast.success(done)
    })

  const send = () =>
    start(async () => {
      const problem = await sendInvite(e.email)
      if (problem) toast.error(problem)
    })

  const when =
    status === "invited" ? `Invited ${formatDay(e.invitedAt!)}`
    : `Joined ${formatDay(e.joinedAt)}`

  return (
    <li className={cn("flex items-center gap-3 px-4 py-2.5 sm:px-6", pending && "opacity-60")}>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{e.email}</div>
        <div className="truncate text-xs text-muted-foreground">
          {when}{e.source === "invite" ? " · Added by you" : ""}
        </div>
      </div>
      <span className={cn("hidden shrink-0 rounded-full px-2 py-0.5 text-xs font-medium sm:inline", STATUS[status].className)}>
        {STATUS[status].label}
      </span>
      {status === "waiting" ? (
        <Button size="sm" variant="outline" disabled={pending} onClick={send}>
          <Send /> Invite
        </Button>
      ) : (
        <Button size="sm" variant="outline" disabled={pending} onClick={send}>
          <Send /> Send again
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon-sm" variant="ghost" aria-label={`More for ${e.email}`} disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {status === "invited" ? (
            <>
              <DropdownMenuItem onSelect={() => void copyInvite()}><Copy /> Copy invite</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => act(uninvite, "Invite taken back")}><Undo2 /> Take invite back</DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          ) : null}
          <DropdownMenuItem variant="destructive" onSelect={() => act(removeFromWaitlist, "Removed from the waitlist")}>
            <Trash2 /> Remove from waitlist
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )
}
