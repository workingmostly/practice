"use client"

import { useEffect, useState, useTransition } from "react"
import { Bell, BellOff, BellRing, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { saveNotifications } from "@/app/(app)/settings/notification-actions"
import { openInstallGuide, useInstallEnv } from "@/components/install/install-guide"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { KINDS, type Kind, type Settings, type Way } from "@/lib/notifications"
import { deviceState, turnOff, turnOn, type DeviceState } from "@/lib/push-device"

/** What to be told about, by email and on devices. Saves as it's changed. */
export function NotificationChoices({ initial }: { initial: Settings }) {
  const [settings, setSettings] = useState(initial)
  const [, start] = useTransition()
  const change = (way: Way, kind: Kind, on: boolean) => {
    const was = settings
    const next = { ...was, [way]: on ? [...was[way], kind] : was[way].filter((k) => k !== kind) }
    setSettings(next)
    start(async () => {
      const { error } = await saveNotifications(next).catch(() => ({ error: "Couldn't save that. Please try again." }))
      if (error) { toast.error(error); setSettings(was) }
    })
  }
  return (
    <div className="rounded-xl border border-hairline">
      <div aria-hidden className="flex items-center gap-2 border-b border-hairline px-4 py-2.5 text-xs font-medium text-muted-foreground">
        <span className="flex-1" /><span className="w-14 text-center">Email</span><span className="w-14 text-center">Device</span>
      </div>
      <ul className="divide-y divide-hairline">
        {KINDS.map((k) => (
          <li key={k.value} className="flex items-center gap-2 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{k.label}</p>
              <p className="text-sm text-pretty text-muted-foreground">{k.detail}</p>
            </div>
            {(["email", "push"] as const).map((way) => (
              <span key={way} className="grid w-14 place-items-center">
                <Checkbox
                  checked={settings[way].includes(k.value)}
                  onCheckedChange={(v) => change(way, k.value, v === true)}
                  aria-label={`${k.label} ${way === "email" ? "by email" : "on your devices"}`}
                />
              </span>
            ))}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Turning notifications on in the browser or phone they're using now. */
export function ThisDevice({ publicKey }: { publicKey: string }) {
  const env = useInstallEnv()
  const [state, setState] = useState<DeviceState | null>(null)
  const [pending, start] = useTransition()
  useEffect(() => { deviceState().then(setState, () => setState("off")) }, [])

  // iPhones only allow it once Practice is on the Home Screen.
  const needsHomeScreen = env.platform === "ios" && !env.standalone
  const place = env.platform === "desktop" ? "this computer" : env.platform === "ios" ? "this iPhone or iPad" : "this phone"
  const on = state === "on"
  const [title, about] = needsHomeScreen ? ["Add Practice to your Home Screen first", "Then open it from there and turn notifications on. Apple only allows them that way."]
    : state === "unsupported" ? ["This browser can’t show notifications", "Try Chrome, Edge, Firefox or Safari."]
    : state === "blocked" ? ["Notifications are blocked", "Allow them for Practice in your browser’s site settings, then come back here."]
    : on ? [`On for ${place}`, "Turn them on anywhere else you use Practice too."]
    : [`Get notifications on ${place}`, "Even when Practice is closed."]
  const Icon = on ? BellRing : state === "blocked" || state === "unsupported" ? BellOff : Bell

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-hairline px-4 py-3">
      <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
      <div className="min-w-48 flex-1" aria-live="polite">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-sm text-pretty text-muted-foreground">{about}</p>
      </div>
      {needsHomeScreen ? <Button size="sm" onClick={() => openInstallGuide()}>Show me</Button>
        : state === "on" ? <Button size="sm" variant="outline" disabled={pending} onClick={() => start(async () => { await turnOff(); setState("off") })}>Turn off</Button>
        : state === "off" ? (
          <Button size="sm" disabled={pending} onClick={() => start(async () => {
            const res = await turnOn(publicKey)
            setState(res.state)
            if (res.error) toast.error(res.error)
          })}>{pending ? <Loader2 className="animate-spin" /> : null} Turn on</Button>
        ) : null}
    </div>
  )
}
