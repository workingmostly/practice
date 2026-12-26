"use client"

import { useSyncExternalStore } from "react"
import { toast } from "sonner"
import { readLayoutHints } from "@/lib/layout-hints"

const EVENT = "practice:hidden"
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb)
  window.addEventListener(EVENT, cb)
  return () => { window.removeEventListener("storage", cb); window.removeEventListener(EVENT, cb) }
}

/**
 * Whether something they can hide should show, and a way to hide it for good on this device, with an Undo.
 * Only the browser knows, so it appears there rather than showing first and blinking away.
 */
export function useHidden(key: string) {
  const shown = useSyncExternalStore(subscribe, () => localStorage.getItem(key) === null, () => false)
  const set = (hidden: boolean) => {
    if (hidden) localStorage.setItem(key, "1")
    else localStorage.removeItem(key)
    readLayoutHints()
    window.dispatchEvent(new Event(EVENT))
  }
  const hide = () => {
    set(true)
    toast("Hidden", { action: { label: "Undo", onClick: () => set(false) } })
  }
  /** Closes it without a word, for things that have been read rather than hidden. */
  const dismiss = () => set(true)
  return { shown, hide, dismiss }
}
