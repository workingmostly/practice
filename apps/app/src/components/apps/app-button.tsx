"use client"

import { useTransition } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { setPracticeApp } from "@/app/(app)/apps/actions"

/** Adds an app to the ones the practice offers its clients, or takes it away. */
export function AppButton({ app, label, on, clients }: { app: string; label: string; on: boolean; /** How many are set to use it. */ clients: number }) {
  const [pending, start] = useTransition()
  const change = () => {
    const using = clients === 1 ? "The client using it keeps" : `The ${clients} clients using it keep`
    if (on && clients && !confirm(`Remove ${label}? ${using} it on their profile until you change it.`)) return
    start(async () => {
      const res = await setPracticeApp(app, !on)
      if (res.error) toast.error(res.error)
      else toast.success(on ? `${label} removed` : `${label} added`)
    })
  }
  return (
    <Button size="sm" variant="outline" disabled={pending} aria-label={`${on ? "Remove" : "Add"} ${label}`} onClick={change}>
      {pending ? <Loader2 className="animate-spin" /> : null}{on ? "Remove" : "Add"}
    </Button>
  )
}
