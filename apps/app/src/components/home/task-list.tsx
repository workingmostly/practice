"use client"

import { useOptimistic, useState, useTransition } from "react"
import Link from "next/link"
import { AlarmClock, CheckCheck, Loader2, MoreHorizontal, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { addTask, completeTask, deleteTask, snoozeTask } from "@/app/(app)/home/actions"
import type { HomeData } from "@/lib/data/home"
import { cn } from "@/lib/utils"

export function TaskList({ tasks, toReview }: { tasks: HomeData["tasks"]; toReview: number }) {
  const [shown, hide] = useOptimistic(tasks, (list, id: string) => list.filter((t) => t.id !== id))
  const [title, setTitle] = useState("")
  const [due, setDue] = useState("")
  const [adding, startAdd] = useTransition()
  const [, start] = useTransition()

  const act = (id: string, fn: () => Promise<void>, message?: string) =>
    start(async () => {
      hide(id)
      await fn()
      if (message) toast.success(message)
    })

  const empty = !shown.length && !toReview
  return (
    <div className="flex flex-1 flex-col">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!title.trim()) return
          startAdd(async () => {
            const res = await addTask(title, due || null)
            if (res.error) toast.error(res.error)
            else { setTitle(""); setDue("") }
          })
        }}
      >
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a reminder…" maxLength={200} aria-label="New task" />
        <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="w-36 shrink-0" aria-label="Due date" />
        <Button type="submit" size="icon" variant="outline" disabled={adding || !title.trim()} aria-label="Add task">
          {adding ? <Loader2 className="animate-spin" /> : <Plus />}
        </Button>
      </form>

      {empty ? (
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-8 text-center">
          <div className="mb-3 grid size-10 place-items-center rounded-xl border border-hairline bg-muted/60 shadow-card">
            <CheckCheck className="size-[18px] text-muted-foreground" />
          </div>
          <p className="text-sm font-medium">You&apos;re all caught up</p>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
            Add a reminder above. Check-ins to review and failed payments land here too.
          </p>
        </div>
      ) : null}
      <ul className={cn("mt-3 divide-y divide-hairline", empty && "hidden")}>
        {toReview ? (
          <li className="flex items-center gap-3 py-2.5 text-sm">
            <span className="size-4 shrink-0 rounded-[4px] bg-brand/15" />
            <Link href="/check-ins?status=to_review" className="flex-1 hover:underline">
              {toReview} check-in{toReview === 1 ? "" : "s"} to review
            </Link>
          </li>
        ) : null}
        {shown.map((t) => (
          <li key={t.id} className="group flex items-center gap-3 py-2.5 text-sm">
            <Checkbox aria-label={`Done: ${t.title}`} onCheckedChange={() => act(t.id, () => completeTask(t.id), "Done")} />
            <div className="min-w-0 flex-1">
              <div className="truncate">{t.title}</div>
              {t.due || t.client ? (
                <div className={cn("text-xs text-muted-foreground", t.overdue && "text-destructive")}>
                  {[t.due, t.client?.name].filter(Boolean).join(" · ")}
                </div>
              ) : null}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-xs" variant="ghost" aria-label="Task options" className="opacity-60 group-hover:opacity-100"><MoreHorizontal /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => act(t.id, () => snoozeTask(t.id, "tomorrow"), "Snoozed until tomorrow")}><AlarmClock /> Snooze until tomorrow</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => act(t.id, () => snoozeTask(t.id, "week"), "Snoozed until next week")}><AlarmClock /> Snooze until next week</DropdownMenuItem>
                {t.client ? <DropdownMenuItem asChild><Link href={`/clients?client=${t.client.id}`}>Open {t.client.name}</Link></DropdownMenuItem> : null}
                <DropdownMenuItem variant="destructive" onSelect={() => act(t.id, () => deleteTask(t.id))}><Trash2 /> Delete</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ))}
      </ul>
    </div>
  )
}
