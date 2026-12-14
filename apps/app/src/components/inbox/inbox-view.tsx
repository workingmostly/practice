"use client"

import { useEffect, useTransition } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Archive, ArchiveRestore, ChevronLeft, ExternalLink, Inbox as InboxIcon, Loader2, Mail, MailOpen, Trash2, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { Button } from "@/components/ui/button"
import { archiveItem, convertToClient, deleteItem, markRead } from "@/app/(app)/inbox/actions"
import type { InboxData } from "@/lib/data/inbox"
import { cn } from "@/lib/utils"

const SOURCE: Record<string, { label: string; icon: string | null }> = {
  practice_form: { label: "Enquiry form", icon: null },
  gmail: { label: "Gmail", icon: null },
  google_forms: { label: "Google Forms", icon: null },
  typeform: { label: "Typeform", icon: null },
}

export function InboxView({ data, filter }: { data: InboxData; filter: string }) {
  const router = useRouter()
  const params = useSearchParams()
  const openId = params.get("item")
  const [pending, start] = useTransition()

  const href = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) p.delete(k)
      else p.set(k, v)
    }
    return `/inbox${p.size ? `?${p}` : ""}`
  }

  // Opening an unread item marks it read.
  useEffect(() => {
    if (data.open && !data.open.read_at) markRead(data.open.id)
  }, [data.open])

  const o = data.open
  return (
    <div className="grid min-h-[calc(100dvh-8rem)] md:grid-cols-[minmax(280px,380px)_minmax(0,1fr)]">
      <div className={cn("border-r border-hairline", o && "hidden md:block")}>
        {data.items.length ? (
          <ul>
            {data.items.map((i) => (
              <li key={i.id}>
                <Link
                  href={href({ item: i.id })}
                  scroll={false}
                  className={cn("flex gap-3 border-b border-hairline px-4 py-3 hover:bg-muted/50", i.id === openId && "bg-muted")}
                >
                  <div className="relative">
                    <ClientAvatar name={i.from_name ?? i.from_email ?? "?"} />
                    <span className="absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full bg-background shadow-sm">
                      <Mail className="size-2.5 text-muted-foreground" />
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className={cn("truncate text-sm", !i.read_at ? "font-semibold" : "font-medium")}>{i.from_name ?? i.from_email ?? "Unknown"}</span>
                      <span className="ml-auto shrink-0 text-xs text-muted-foreground">{i.when}</span>
                    </div>
                    <div className="truncate text-sm">{i.subject ?? SOURCE[i.source]?.label}</div>
                    <div className="truncate text-xs text-muted-foreground">{i.body ?? ""}</div>
                  </div>
                  {!i.read_at ? <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" aria-label="Unread" /> : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="grid place-items-center gap-2 px-6 py-16 text-center">
            <InboxIcon className="size-6 text-muted-foreground" />
            <p className="font-medium">{filter === "all" ? "No messages yet" : "Nothing here"}</p>
            <p className="max-w-xs text-sm text-muted-foreground">
              {data.profilePublished && data.formPublished
                ? "Enquiries from your profile's form land here."
                : <>Publish your <Link href="/profile" className="underline">profile</Link> so people can send enquiries through its form.</>}
            </p>
          </div>
        )}
      </div>

      <div className={cn(!o && "hidden md:grid md:place-items-center")}>
        {o ? (
          <article className="px-4 py-4 sm:px-6">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Button size="sm" variant="ghost" className="md:hidden" asChild><Link href={href({ item: null })}><ChevronLeft /> Back</Link></Button>
              <div className="ml-auto flex flex-wrap gap-1.5">
                {o.client ? (
                  <Button size="sm" variant="outline" asChild><Link href={`/clients?client=${o.client.id}`}>Open {o.client.name}</Link></Button>
                ) : o.kind === "enquiry" ? (
                  <Button
                    size="sm"
                    disabled={pending}
                    onClick={() => start(async () => {
                      const res = await convertToClient(o.id)
                      if (res.error) toast.error(res.error)
                      else { toast.success("Client added"); router.push(`/clients?client=${res.clientId}`) }
                    })}
                  >
                    {pending ? <Loader2 className="animate-spin" /> : <UserPlus />} Convert to client
                  </Button>
                ) : null}
                {o.from_email ? <Button size="sm" variant="outline" asChild><a href={`mailto:${o.from_email}?subject=${encodeURIComponent(`Re: ${o.subject ?? "your enquiry"}`)}`}><Mail /> Reply</a></Button> : null}
                {o.thread_url ? <Button size="sm" variant="outline" asChild><a href={o.thread_url} target="_blank" rel="noreferrer"><ExternalLink /> Original</a></Button> : null}
                <Button size="icon-sm" variant="ghost" aria-label="Mark unread" title="Mark unread" onClick={() => start(async () => { await markRead(o.id, false); router.push(href({ item: null })) })}><MailOpen /></Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={o.archived_at ? "Move to inbox" : "Archive"}
                  title={o.archived_at ? "Move to inbox" : "Archive"}
                  onClick={() => start(async () => { await archiveItem(o.id, !o.archived_at); toast.success(o.archived_at ? "Moved to inbox" : "Archived"); router.push(href({ item: null })) })}
                >
                  {o.archived_at ? <ArchiveRestore /> : <Archive />}
                </Button>
                <Button size="icon-sm" variant="ghost" aria-label="Delete" title="Delete" onClick={() => { if (confirm("Delete this message?")) start(async () => { await deleteItem(o.id); router.push(href({ item: null })) }) }}><Trash2 /></Button>
              </div>
            </div>
            <h2 className="text-lg font-semibold">{o.subject ?? "Message"}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {o.from_name}{o.from_email ? ` · ${o.from_email}` : ""} · {o.when} · {SOURCE[o.source]?.label}
            </p>
            {o.answers.length ? (
              <dl className="mt-6 grid gap-4">
                {o.answers.map((a) => (
                  <div key={a.label}>
                    <dt className="text-xs text-muted-foreground first-letter:uppercase">{a.label}</dt>
                    <dd className="mt-0.5 whitespace-pre-line">{a.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-6 whitespace-pre-line">{o.body}</p>
            )}
          </article>
        ) : data.items.length ? (
          <p className="text-sm text-muted-foreground">Choose a message to read it.</p>
        ) : null}
      </div>
    </div>
  )
}
