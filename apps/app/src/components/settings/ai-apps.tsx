"use client"

import { useTransition } from "react"
import { Copy, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { disconnectAiApp } from "@/app/(app)/settings/actions"

export type AiApp = { id: string; name: string; since: string }

/** The address to add Practice to Claude or ChatGPT, and the AI apps already connected. */
export function AiApps({ url, apps }: { url: string; apps: AiApp[] }) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-2 rounded-xl border border-hairline p-4">
        <p className="text-sm">
          In Claude, open <span className="font-medium">Settings → Connectors → Add custom connector</span> and paste this address.
          You’ll be asked to sign in to Practice and approve it.
        </p>
        <div className="flex gap-2">
          <Input readOnly value={url} onFocus={(e) => e.target.select()} className="font-mono text-sm" aria-label="Practice MCP address" />
          <Button variant="outline" onClick={() => { navigator.clipboard.writeText(url); toast.success("Address copied") }}><Copy /> Copy</Button>
        </div>
      </div>
      {apps.length ? (
        <ul className="divide-y divide-hairline rounded-xl border border-hairline">
          {apps.map((a) => <Row key={a.id} app={a} />)}
        </ul>
      ) : null}
    </div>
  )
}

function Row({ app }: { app: AiApp }) {
  const [pending, start] = useTransition()
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="grid size-8 place-items-center rounded-md bg-muted"><Sparkles className="size-4 text-muted-foreground" /></div>
      <div className="min-w-0 flex-1">
        <div className="font-medium">{app.name}</div>
        <div className="text-sm text-muted-foreground">Connected {app.since} · can read your practice</div>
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
