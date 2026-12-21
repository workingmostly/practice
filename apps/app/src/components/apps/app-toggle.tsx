"use client"

import { useOptimistic, useTransition } from "react"
import { toast } from "sonner"
import { Switch } from "@/components/ui/switch"
import { setPracticeApp } from "@/app/(app)/apps/actions"

/** Whether the practice offers an app to its clients. */
export function AppToggle({ app, label, on, disabled }: { app: string; label: string; on: boolean; disabled?: boolean }) {
  const [value, setValue] = useOptimistic(on)
  const [, start] = useTransition()
  return (
    <Switch
      checked={value}
      disabled={disabled}
      aria-label={`Offer ${label} to clients`}
      onCheckedChange={(v) => start(async () => {
        setValue(v)
        const res = await setPracticeApp(app, v)
        if (res.error) toast.error(res.error)
      })}
    />
  )
}
