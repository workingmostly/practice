"use client"

import { Link2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"

/** Copies a client's nutrition link, to send them: their targets and food diary. */
export function CopyNutritionLink({ name, link, icon = false }: { name: string; link: string; icon?: boolean }) {
  const first = name.split(" ")[0]
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toast.success(`Copied ${first}’s nutrition link`)
    } catch {
      toast.error("Couldn't copy the link. Please try again.")
    }
  }
  return icon
    ? <Button size="icon-xs" variant="ghost" aria-label={`Copy ${name}’s nutrition link`} title="Copy their nutrition link" onClick={copy}><Link2 /></Button>
    : <Button size="sm" variant="outline" onClick={copy}><Link2 /> Copy link</Button>
}
