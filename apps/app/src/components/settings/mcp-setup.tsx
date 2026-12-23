"use client"

import { useState, useTransition } from "react"
import { Check, Copy, MessageSquareText } from "lucide-react"
import { toast } from "sonner"
import { PracticeLogo } from "@practice/brand/logo"
import { Button } from "@/components/ui/button"
import { disconnectAiApp } from "@/app/(app)/settings/actions"
import { cn } from "@/lib/utils"

export type AiApp = { id: string; name: string; since: string }

const APPS = {
  claude: {
    label: "Claude",
    icon: "/icons/claude.png",
    add: <>In Claude, open <b>Settings → Connectors</b> and choose <b>Add custom connector</b>. Name it Practice and paste the address.</>,
  },
  chatgpt: {
    label: "ChatGPT",
    icon: "/icons/chatgpt.png",
    add: <>In ChatGPT, turn on <b>Developer mode</b> in <b>Settings → Apps &amp; Connectors → Advanced</b>, then choose <b>Create</b>, name it Practice and paste the address.</>,
  },
} as const

const QUESTIONS = [
  "Who hasn’t checked in this week?",
  "How much have I billed this month?",
  "Show me Dan’s current training plan",
  "Who’s training with me tomorrow?",
]

/** Settings → MCP: how to connect Claude or ChatGPT to Practice, and the apps already connected. */
export function McpSetup({ url, apps, upgrade }: { url: string; apps: AiApp[]; /** On the free plan, how to get this instead of how to set it up. */ upgrade?: React.ReactNode }) {
  const [which, setWhich] = useState<keyof typeof APPS>("claude")
  const [copied, setCopied] = useState(false)
  const copy = (text: string, message: string) => {
    navigator.clipboard.writeText(text)
    toast.success(message)
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-hairline">
      {/* intro */}
      <div className="flex flex-wrap items-center gap-4 border-b border-hairline bg-sidebar/60 px-5 py-5">
        <div className="flex items-center" aria-hidden>
          <span className="grid size-10 place-items-center rounded-xl bg-foreground text-background ring-2 ring-background">
            <PracticeLogo className="h-4 w-auto" />
          </span>
          <img src="/icons/claude.png" alt="" className="-ml-2 size-10 rounded-xl ring-2 ring-background" />
          <img src="/icons/chatgpt.png" alt="" className="-ml-2 size-10 rounded-xl ring-2 ring-background" />
        </div>
        <div className="min-w-56 flex-1">
          <p className="font-semibold tracking-tight">Ask AI about your practice</p>
          <p className="text-sm text-muted-foreground">Connect Claude or ChatGPT, then ask about your clients in plain English. It can read your practice but can’t change anything.</p>
        </div>
        {upgrade ? <div className="flex items-center gap-3 text-sm text-muted-foreground">{upgrade}</div> : apps.length ? (
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">Connected</span>
        ) : null}
      </div>

      {/* steps */}
      {upgrade ? null : <ol className="grid grid-cols-[minmax(0,1fr)] gap-6 px-5 py-6">
        <Step n={1} title="Copy your Practice MCP address">
          <div className="flex gap-2">
            <code className="flex h-9 min-w-0 flex-1 items-center rounded-lg border border-hairline bg-muted/40 px-3 font-mono text-sm"><span className="truncate">{url}</span></code>
            <Button
              variant="outline"
              onClick={() => { copy(url, "Address copied"); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
            >
              {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </Step>

        <Step n={2} title={`Add it to ${APPS[which].label}`}>
          <div className="mb-1 inline-flex w-fit rounded-lg bg-muted p-0.5" role="tablist" aria-label="AI app">
            {(Object.keys(APPS) as (keyof typeof APPS)[]).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={which === k}
                onClick={() => setWhich(k)}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-3 py-1 text-sm font-medium text-muted-foreground transition-colors",
                  which === k && "bg-background text-foreground shadow-sm",
                )}
              >
                <img src={APPS[k].icon} alt="" className="size-4 rounded" />
                {APPS[k].label}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted-foreground [&_b]:font-medium [&_b]:text-foreground">{APPS[which].add}</p>
        </Step>

        <Step n={3} title="Sign in and approve">
          <p className="text-sm text-muted-foreground">{APPS[which].label} opens Practice to ask for your OK. Choose <span className="font-medium text-foreground">Connect</span> and you’re set.</p>
        </Step>
      </ol>}

      {/* things to ask */}
      <div className={cn("px-5 py-5", !upgrade && "border-t border-hairline")}>
        <p className="mb-3 flex items-center gap-2 text-sm font-medium"><MessageSquareText className="size-4 text-muted-foreground" /> {upgrade ? "Ask things like" : "Then try asking"}</p>
        <div className="flex flex-wrap gap-2">
          {QUESTIONS.map((q) => upgrade ? <span key={q} className="rounded-full border border-hairline px-3 py-1.5 text-sm">{q}</span> : (
            <button
              key={q}
              type="button"
              onClick={() => copy(q, `Copied. Paste it into ${APPS[which].label}`)}
              className="rounded-full border border-hairline bg-background px-3 py-1.5 text-sm transition-colors hover:bg-muted"
              title="Copy"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* connected apps */}
      {apps.length ? (
        <ul className="divide-y divide-hairline border-t border-hairline">
          {apps.map((a) => <Row key={a.id} app={a} paused={Boolean(upgrade)} />)}
        </ul>
      ) : null}
    </div>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3">
      <span className="grid size-7 place-items-center rounded-full bg-foreground text-xs font-semibold text-background">{n}</span>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
        <p className="pt-1 text-sm font-medium">{title}</p>
        {children}
      </div>
    </li>
  )
}

function Row({ app, paused }: { app: AiApp; paused: boolean }) {
  const [pending, start] = useTransition()
  const icon = /claude/i.test(app.name) ? "/icons/claude.png" : /chatgpt|openai/i.test(app.name) ? "/icons/chatgpt.png" : null
  return (
    <li className="flex items-center gap-3 px-5 py-3">
      {icon ? <img src={icon} alt="" className="size-8 rounded-md" /> : <div className="grid size-8 place-items-center rounded-md bg-muted text-sm font-semibold">{app.name.slice(0, 1)}</div>}
      <div className="min-w-0 flex-1">
        <div className="font-medium">{app.name}</div>
        <div className="text-sm text-muted-foreground">Connected {app.since} · {paused ? "paused until you go Pro" : "can read your practice"}</div>
      </div>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => {
          if (!confirm(`Disconnect ${app.name}? It will no longer be able to read your practice.`)) return
          start(async () => {
            const res = await disconnectAiApp(app.id)
            if (res.error) toast.error(res.error)
            else toast.success(`${app.name} disconnected`)
          })
        }}
      >
        Disconnect
      </Button>
    </li>
  )
}
