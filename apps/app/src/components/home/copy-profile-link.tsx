"use client"

import { useState } from "react"
import { Check, Link2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"

/** "Share your profile": the share sheet on a phone; on a computer, copies the link and says so. */
export function CopyProfileLink({ url, published }: { url: string; published: boolean }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    // Phones: the system share sheet (Messages, WhatsApp, Instagram…). Computers: copy the link.
    if (typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches) {
      try {
        return await navigator.share({ url: `https://${url}` })
      } catch (e) {
        if ((e as Error).name === "AbortError") return
      }
    }
    try {
      await navigator.clipboard.writeText(`https://${url}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
      toast.success("Profile link copied", { description: published ? `https://${url}` : "It opens once you publish your profile." })
    } catch {
      toast.error("Couldn't copy your link", { description: `https://${url}` })
    }
  }
  return (
    <Button size="sm" variant="outline" onClick={copy} title={`Copy https://${url}`}>
      {copied ? <Check /> : <Link2 />}
      {copied ? "Link copied" : "Share your profile"}
    </Button>
  )
}
