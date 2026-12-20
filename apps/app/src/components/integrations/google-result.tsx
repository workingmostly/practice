"use client"

import { useEffect } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"

const RESULTS: Record<string, [ok: boolean, title: string, description?: string]> = {
  connected: [true, "Google connected"],
  cancelled: [false, "Google wasn't connected", "You can connect it any time."],
  calendar: [false, "Calendar access is needed", "Connect again and leave the calendar permission ticked."],
  owner: [false, "Only the practice owner can connect Google"],
  unavailable: [false, "Connecting Google isn't available yet"],
  failed: [false, "Couldn't connect Google", "Please try again."],
}

/** After coming back from Google: says how it went, once, then tidies `?google=` out of the address. */
export function GoogleResult() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const result = params.get("google")
  useEffect(() => {
    if (!result) return
    const r = RESULTS[result]
    if (r) (r[0] ? toast.success : toast.error)(r[1], r[2] ? { description: r[2] } : undefined)
    const next = new URLSearchParams(params)
    next.delete("google")
    router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false })
  }, [result, params, pathname, router])
  return null
}
