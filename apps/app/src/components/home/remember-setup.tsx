"use client"

import { useEffect } from "react"
import { HOME_SETUP, readLayoutHints } from "@/lib/layout-hints"

/** Notes what Home has under its figures, so that next time it can load in the same shape: things to set up, optional extras, or nothing. */
export function RememberSetup({ setup }: { setup: "setup" | "extras" | "none" }) {
  useEffect(() => {
    try { localStorage.setItem(HOME_SETUP, setup) } catch {}
    readLayoutHints()
  }, [setup])
  return null
}
