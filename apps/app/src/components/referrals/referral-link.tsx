"use client"

import { useState } from "react"
import { Check, Copy, Share } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

/** Their link, with a button to copy it, or on a phone to send it. */
export function ReferralLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      toast.success("Referral link copied")
    } catch {
      toast.error("Couldn't copy your link. Please try again.")
    }
  }
  const share = async () => {
    try {
      await navigator.share({ url: link })
    } catch (e) {
      if ((e as Error).name !== "AbortError") await copy()
    }
  }
  return (
    <div className="flex gap-2">
      <Input readOnly aria-label="Your referral link" value={link.replace(/^https:\/\/(www\.)?/, "")} onFocus={(e) => e.target.select()} className="h-9 min-w-0 flex-1" />
      <Button size="lg" onClick={copy} className="h-9 min-w-24 pointer-coarse:hidden">{copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}</Button>
      <Button size="lg" onClick={share} className="hidden h-9 pointer-coarse:inline-flex"><Share /> Share</Button>
    </div>
  )
}
