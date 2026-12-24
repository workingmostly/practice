"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Bell, BellOff, BellRing, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { saveNotifications } from "@/app/(app)/settings/notification-actions"
import { openInstallGuide, useInstallEnv } from "@/components/install/install-guide"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { KINDS, type Kind, type Settings, type Way } from "@/lib/notifications"
import { deviceState, rememberChoice, turnOff, turnOn, type DeviceState } from "@/lib/push-device"

/**
 * What to be told about, by email and on devices. Saves as it's changed. `devices`: whether notifications are on
 * anywhere. Until they are, nothing in that column is ticked, because nothing would arrive. Without it, there's no column.
 */
export function NotificationChoices({ initial, devices }: { initial: Settings; devices?: boolean }) {
  const ways: Way[] = devices === undefined ? ["email"] : ["email", "push"]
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
        <span className="flex-1" /><span className="w-14 text-center">Email</span>{devices === undefined ? null : <span className="w-14 text-center">Device</span>}
      </div>
      <ul className="divide-y divide-hairline">
        {KINDS.map((k) => (
          <li key={k.value} className="flex items-center gap-2 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{k.label}</p>
              <p className="text-sm text-pretty text-muted-foreground">{k.detail}</p>
            </div>
            {ways.map((way) => (
              <span key={way} className="grid w-14 place-items-center">
                <Checkbox
                  checked={settings[way].includes(k.value) && (way === "email" || devices === true)}
                  disabled={way === "push" && !devices}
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
export function ThisDevice({ publicKey, userId }: { publicKey: string; userId: string }) {
  const router = useRouter()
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
        : state === "on" ? <Button size="sm" variant="outline" disabled={pending} onClick={() => start(async () => { await turnOff(); rememberChoice(userId, "off"); setState("off"); router.refresh() })}>Turn off</Button>
        : state === "off" ? (
          <Button size="sm" disabled={pending} onClick={() => start(async () => {
            const res = await turnOn(publicKey)
            setState(res.state)
            if (res.error) toast.error(res.error)
            if (res.state === "on") { rememberChoice(userId, "on"); router.refresh() }
          })}>{pending ? <Loader2 className="animate-spin" /> : null} Turn on</Button>
        ) : null}
    </div>
  )
}
