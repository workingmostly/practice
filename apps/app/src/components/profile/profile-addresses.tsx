"use client"

import { useState } from "react"
import { Check, Copy, ExternalLink } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import type { ProfileAddress } from "@/lib/profile"

/** Every address the coach can share for their profile, each with Copy and Open. */
export function ProfileAddresses({ addresses, published }: { addresses: ProfileAddress[]; published: boolean }) {
  const [copied, setCopied] = useState<string | null>(null)
  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(url)
      setTimeout(() => setCopied((c) => (c === url ? null : c)), 1500)
    } catch {
      toast.error("Couldn't copy. Select the address and copy it instead.")
    }
  }
  return (
    <div className="grid grid-cols-1 gap-2">
      <ul className="divide-y divide-hairline rounded-lg border border-hairline">
        {addresses.map((a) => (
          <li key={a.url} className="flex items-center gap-2 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="text-xs text-muted-foreground">{a.label}</div>
              <div className="truncate font-mono text-xs select-all @md:text-[13px]">{a.url.replace(/^https:\/\//, "")}</div>
              <div className="hidden text-xs text-muted-foreground @lg:block">{a.description}</div>
            </div>
            <Button size="icon" variant="ghost" className="size-8" aria-label={`Copy ${a.label.toLowerCase()}`} onClick={() => copy(a.url)}>
              {copied === a.url ? <Check className="text-success" /> : <Copy />}
            </Button>
            <Button size="icon" variant="ghost" className="size-8" aria-label={`Open ${a.label.toLowerCase()}`} asChild>
              <a href={a.url} target="_blank" rel="noreferrer"><ExternalLink /></a>
            </Button>
          </li>
        ))}
      </ul>
      {!published ? <p className="text-xs text-muted-foreground">These open once your profile is published. Until then, visitors see a “not found” page.</p> : null}
    </div>
  )
}
