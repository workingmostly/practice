"use client"

import { useState, useTransition } from "react"
import { Check, Copy, Loader2, Mail, MoreHorizontal, Send, Trash2, Undo2, UserPlus, Users } from "lucide-react"
import { toast } from "sonner"
import { invite, removeFromWaitlist, uninvite } from "@/app/(app)/admin/actions"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import type { WaitlistEntry } from "@/lib/data/admin"
import { formatDay } from "@/lib/format"
import { cn } from "@/lib/utils"
import { EmptyState } from "@/components/empty-state"

const SIGN_IN_URL = "https://app.ourpractice.co/login"
const SUBJECT = "You’re in: welcome to Practice"
const message = () =>
  `You’re in! Sign in to Practice at ${SIGN_IN_URL} with this email address. Google or email both work, and it takes a minute to set up your practice.`

const copyInvite = () => navigator.clipboard.writeText(message()).then(() => toast.success("Invite message copied"))
const mailto = (email: string) =>
  `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(message())}`

/** Invite someone by email, whether or not they're on the waitlist. */
export function InviteForm() {
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <form
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        start(async () => {
          const address = email.trim().toLowerCase()
          const res = await invite(address)
          if (res.error) return setError(res.error)
          setEmail("")
          toast.success(`${address} can now sign up`, {
            description: "Let them know with the invite message.",
            action: { label: "Copy invite", onClick: () => void copyInvite() },
          })
        })
      }}
    >
      <div className="flex gap-2">
        <Input
          type="email"
          required
          placeholder="coach@example.com"
          aria-label="Email address to invite"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-9 flex-1"
        />
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <UserPlus />} Invite
        </Button>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </form>
  )
}

const STATUS = {
  waiting: { label: "Waiting", className: "bg-muted text-muted-foreground" },
  invited: { label: "Invited", className: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300" },
  joined: { label: "Signed up", className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" },
} as const

export function WaitlistRows({ entries }: { entries: WaitlistEntry[] }) {
  if (!entries.length) {
    return <EmptyState icon={Users} title="Nobody on the waitlist yet" size="compact" />
  }
  return (
    <ul className="divide-y divide-hairline">
      {entries.map((e) => <Row key={e.email} entry={e} />)}
    </ul>
  )
}

function Row({ entry: e }: { entry: WaitlistEntry }) {
  const [pending, start] = useTransition()
  const status = e.signedUpAt ? "joined" : e.invitedAt ? "invited" : "waiting"
  const act = (fn: (email: string) => Promise<{ error?: string }>, done: string) =>
    start(async () => {
      const res = await fn(e.email)
      if (res.error) toast.error(res.error)
      else toast.success(done)
    })

  const when =
    status === "joined" ? `Signed up ${formatDay(e.signedUpAt!)}`
    : status === "invited" ? `Invited ${formatDay(e.invitedAt!)}`
    : `Joined ${formatDay(e.joinedAt)}`

  return (
    <li className={cn("flex items-center gap-3 py-2.5", pending && "opacity-60")}>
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
        <Button size="sm" variant="outline" disabled={pending} onClick={() => act(invite, `${e.email} can now sign up`)}>
          <Check /> Let in
        </Button>
      ) : status === "invited" ? (
        <Button size="sm" variant="outline" onClick={() => void copyInvite()}>
          <Copy /> Copy invite
        </Button>
      ) : null}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon-sm" variant="ghost" aria-label={`More for ${e.email}`} disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {status !== "joined" ? (
            <DropdownMenuItem asChild>
              <a href={mailto(e.email)}><Mail /> Email an invite</a>
            </DropdownMenuItem>
          ) : null}
          {status === "invited" ? (
            <DropdownMenuItem onSelect={() => act(uninvite, "Invite taken back")}><Undo2 /> Take invite back</DropdownMenuItem>
          ) : null}
          {status === "waiting" ? (
            <DropdownMenuItem onSelect={() => act(invite, `${e.email} can now sign up`)}><Send /> Let in</DropdownMenuItem>
          ) : null}
          {status !== "joined" ? <DropdownMenuSeparator /> : null}
          <DropdownMenuItem variant="destructive" onSelect={() => act(removeFromWaitlist, "Removed from the waitlist")}>
            <Trash2 /> Remove from waitlist
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )
}
