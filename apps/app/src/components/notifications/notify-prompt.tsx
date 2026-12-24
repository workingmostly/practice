"use client"

import { useEffect, useState, useTransition } from "react"
import { usePathname } from "next/navigation"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { useInstallNudge } from "@/components/install/install-guide"
import { Button } from "@/components/ui/button"
import { deviceState, lastChoice, rememberChoice, turnOn } from "@/lib/push-device"

/**
 * Asks about notifications once in each browser, soon after they first arrive. It's our own question first: browsers
 * only let us ask from a tap, and someone who says no to theirs has to dig through its settings to change their mind.
 * Someone who had them on before signing out gets them back without being asked.
 */
export function NotifyPrompt({ publicKey, userId }: { publicKey: string; userId: string }) {
  const [asking, setAsking] = useState(false)
  const [pending, start] = useTransition()
  const path = usePathname()
  const installFirst = useInstallNudge()

  useEffect(() => {
    let here = true
    const t = setTimeout(async () => {
      const choice = lastChoice(userId)
      if (choice === "off") return
      const state = await deviceState()
      if (state === "on") return rememberChoice(userId, "on")
      // Unsupported covers iPhones too, until Practice is on the Home Screen. Blocked is their answer.
      if (state !== "off") return
      if (choice === "on" && Notification.permission === "granted" && (await turnOn(publicKey, true)).state === "on") return
      if (here) setAsking(true)
    }, 1200)
    return () => { here = false; clearTimeout(t) }
  }, [publicKey, userId])

  // One question at a time: not beside the Home Screen card, nor in Settings, which has its own.
  if (!asking || path.startsWith("/settings") || (installFirst && path === "/home")) return null

  const notNow = () => { rememberChoice(userId, "off"); setAsking(false) }
  const yes = () => start(async () => {
    const { state, error } = await turnOn(publicKey)
    if (error) { toast.error(error); return }
    if (state === "on") rememberChoice(userId, "on")
    if (state === "blocked") toast("Notifications are blocked", { description: "To change that, allow them for Practice in your browser’s site settings." })
    // Closing the browser's question without answering leaves ours open.
    if (state !== "off") setAsking(false)
  })

  return (
    <section
      aria-labelledby="notify-title"
      className="fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-40 overflow-hidden rounded-2xl bg-popover text-popover-foreground shadow-[0_0_0_1px_rgba(17,17,17,.07),0_12px_40px_rgba(17,17,17,.16)] animate-in duration-300 fade-in slide-in-from-bottom-4 motion-reduce:animate-none md:inset-x-auto md:right-6 md:bottom-6 md:w-[340px] dark:shadow-[0_0_0_1px_rgba(255,255,255,.1),0_12px_40px_rgba(0,0,0,.6)]"
    >
      <Preview />
      <div className="p-4">
        <h2 id="notify-title" className="text-[15px] font-semibold">Know when a client needs you</h2>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">Get a notification when someone enquires, pays, signs a waiver or logs a workout.</p>
        <div className="mt-4 flex items-center gap-2">
          <Button size="sm" onClick={yes} disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : null} Turn on notifications</Button>
          <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={notNow} disabled={pending}>Not now</Button>
        </div>
      </div>
    </section>
  )
}

/** One arriving, with another behind it. */
function Preview() {
  return (
    <div aria-hidden className="bg-muted/50 bg-[radial-gradient(circle_at_1px_1px,rgba(17,17,17,.08)_1px,transparent_0)] bg-[length:12px_12px] px-5 pt-5 pb-6 dark:bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,.09)_1px,transparent_0)]">
      <div className="relative">
        <div className="absolute inset-x-3 -bottom-2 h-8 rounded-xl bg-background/70 ring-1 ring-black/5 dark:bg-foreground/5 dark:ring-white/10" />
        <div className="relative flex items-center gap-2.5 rounded-xl bg-background p-2.5 shadow-[0_2px_10px_rgba(17,17,17,.08)] ring-1 ring-black/5 dark:bg-[#2A2826] dark:ring-white/10">
          <img src="/apple-icon.png" alt="" className="size-8 rounded-[9px] ring-1 ring-black/5 dark:hidden" />
          <img src="/icons/practice-dark.svg" alt="" className="hidden size-8 rounded-[9px] ring-1 ring-white/15 dark:block" />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2 text-[13px] font-semibold"><span className="truncate">New enquiry from Priya Shah</span><span className="text-[11px] font-normal text-muted-foreground">now</span></div>
            <div className="truncate text-xs text-muted-foreground">They’ve filled in your enquiry form</div>
          </div>
        </div>
      </div>
    </div>
  )
}
