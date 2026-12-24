"use client"

import { addDevice, hasDevice, removeDevice } from "@/app/(app)/settings/notification-actions"

/** Notifications in this browser: asking, turning on, and turning off. */
export type DeviceState = "unsupported" | "blocked" | "off" | "on"

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
const current = async () => (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription() ?? null

const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))

export async function deviceState(): Promise<DeviceState> {
  if (!supported()) return "unsupported"
  if (Notification.permission === "denied") return "blocked"
  const sub = Notification.permission === "granted" ? await current() : null
  return sub && (await hasDevice(sub.endpoint)) ? "on" : "off"
}

/** What someone last chose in this browser, so they're asked once, and signing back in puts it back how it was. */
const choiceKey = (userId: string) => `practice:notify:${userId}`
export const lastChoice = (userId: string) => localStorage.getItem(choiceKey(userId)) as "on" | "off" | null
export const rememberChoice = (userId: string, choice: "on" | "off") => localStorage.setItem(choiceKey(userId), choice)

/**
 * Has to be called from a tap: browsers only ask then. The exception is `quiet`, for putting it back in a browser
 * that already allows it: nothing to ask, and no notification to show it works.
 */
export async function turnOn(publicKey: string, quiet = false): Promise<{ state: DeviceState; error?: string }> {
  const answer = quiet ? Notification.permission : await Notification.requestPermission()
  if (answer !== "granted") return { state: answer === "denied" ? "blocked" : "off" }
  try {
    await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
    const reg = await navigator.serviceWorker.ready
    const options = { userVisibleOnly: true, applicationServerKey: bytes(publicKey) }
    // One made with an older key can't be reused.
    const sub = await reg.pushManager.subscribe(options).catch(async () => {
      await (await reg.pushManager.getSubscription())?.unsubscribe()
      return reg.pushManager.subscribe(options)
    })
    const { error } = await addDevice(sub.toJSON(), quiet)
    return error ? { state: "off", error } : { state: "on" }
  } catch {
    return { state: "off", error: "This browser couldn't turn notifications on. Check they're allowed for it in your device's settings, then try again." }
  }
}

export async function turnOff() {
  const sub = supported() ? await current() : null
  if (!sub) return
  await removeDevice(sub.endpoint)
  await sub.unsubscribe().catch(() => {})
}
