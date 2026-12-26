"use client"

import { use, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { ArrowRight, X } from "lucide-react"
import { canGetIosApp, getIosApp, IosAppArt } from "@/components/install/ios-app"
import { useSidebar } from "@/components/shell/sidebar-frame"
import { cn } from "@/lib/utils"

/**
 * One feature at a time, shown in the sidebar's spare space above Collapse. Each can be dismissed, and is
 * then gone on this device for good; the next one in the list takes its place. Add new ones to the top.
 */
type Feature = {
  id: string; title: string; body: string; pro?: boolean; art: React.ReactNode
  /** Where it opens, or what it does instead, and whether it can here. */
  href?: string; go?: () => void; here?: () => boolean
}
const FEATURES: Feature[] = [
  {
    id: "ios-app",
    title: "Get the iPhone app",
    body: "On iPad too, for the gym floor",
    go: getIosApp,
    here: canGetIosApp,
    art: <IosAppArt />,
  },
  {
    id: "ai-assistants",
    title: "Ask ChatGPT or Claude",
    body: "About your clients and calendar",
    href: "/settings?tab=ai",
    pro: true,
    art: <AssistantsArt />,
  },
]

const KEY = "practice:features-dismissed"
const EVENT = "practice:features"

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb)
  window.addEventListener(EVENT, cb)
  return () => {
    window.removeEventListener("storage", cb)
    window.removeEventListener(EVENT, cb)
  }
}
const read = () => localStorage.getItem(KEY) ?? ""

/**
 * `skip`: features the practice already uses, so there's nothing to advertise (an assistant that's connected).
 * `onPro`: whether it has Pro. Without it, a Pro feature says so.
 */
export function FeatureCard({ skip, onPro }: { skip: Promise<string[]>; onPro: Promise<boolean> }) {
  const { collapsed } = useSidebar()
  const inUse = use(skip)
  const hasPro = use(onPro)
  // On the server nothing is known yet, so nothing shows: better a card that appears than one that blinks away.
  const raw = useSyncExternalStore(subscribe, read, () => null)
  const [leaving, setLeaving] = useState(false)
  if (raw === null || collapsed) return null
  const dismissed = raw.split(",")
  const feature = FEATURES.find((f) => !dismissed.includes(f.id) && !inUse.includes(f.id) && (f.here?.() ?? true))
  if (!feature) return null

  const dismiss = () => {
    localStorage.setItem(KEY, [...dismissed.filter(Boolean), feature.id].join(","))
    window.dispatchEvent(new Event(EVENT))
  }
  // Opening the feature is as good as dismissing it: the card slides off to the left as the page opens.
  // A timer rather than animationend, so it's dismissed even if the animation never runs.
  const open = () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return dismiss()
    setLeaving(true)
    setTimeout(dismiss, 260)
  }

  const cover = "flex items-center gap-1 text-[13px] font-semibold after:absolute after:inset-0"
  const name = <>{feature.title}<ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" /></>

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-xl bg-background shadow-[0_0_0_1px_rgba(17,17,17,.06),0_-6px_20px_rgba(17,17,17,.10),0_2px_6px_rgba(17,17,17,.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,.08),0_-8px_24px_rgba(0,0,0,.7)]",
        leaving
          ? "pointer-events-none animate-out fill-mode-forwards duration-[260ms] ease-in fade-out slide-out-to-left-[110%]"
          : "animate-in duration-300 fade-in slide-in-from-bottom-1",
      )}
    >
      {feature.art}
      <div className="px-3 pt-2 pb-2.5">
        {/* The whole card opens the feature; the link covers it, and only the × sits above. */}
        {feature.href
          ? <Link href={feature.href} onClick={open} className={cover}>{name}</Link>
          : <button type="button" onClick={() => { feature.go?.(); open() }} className={cover}>{name}</button>}
        <p className="text-xs leading-snug text-muted-foreground">{feature.pro && !hasPro ? "Included with Pro" : feature.body}</p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="absolute top-1 right-1 z-10 grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-black/5 hover:text-foreground"
      >
        <X className="size-3.5" />
      </button>
    </div>
  )
}

/** A question going in, an answer coming back, and who's talking: the assistants, joined to Practice. */
function AssistantsArt() {
  const tile = "size-6 rounded-[7px] bg-white shadow-[0_1px_2px_rgba(0,0,0,.12)] ring-1 ring-black/5"
  const bubble = "rounded-[10px] px-2 py-1 text-[10.5px] leading-tight shadow-[0_1px_2px_rgba(0,0,0,.08)]"
  return (
    <div aria-hidden className="flex flex-col gap-1.5 bg-muted/40 bg-[radial-gradient(circle_at_1px_1px,rgba(17,17,17,.07)_1px,transparent_0)] bg-[length:10px_10px] dark:bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,.09)_1px,transparent_0)] px-3 pt-3 pb-2.5">
      <div className="flex items-center gap-1.5">
        <span className="flex">
          <img src="/icons/claude.png" alt="" className={tile} />
          <img src="/icons/chatgpt.png" alt="" className={`${tile} -ml-1`} />
        </span>
        <span className="w-3 border-t border-dashed border-muted-foreground/50" />
        <img src="/apple-icon.png" alt="" className={`${tile} dark:hidden`} />
        <img src="/icons/practice-dark.svg" alt="" className={`${tile} hidden dark:block dark:ring-white/15`} />
      </div>
      <div className={`${bubble} mr-4 self-start rounded-bl-[3px] bg-white ring-1 ring-black/5 dark:bg-foreground/10 dark:ring-white/10`}>Who missed a check-in?</div>
      <div className={`${bubble} ml-4 self-end rounded-br-[3px] bg-[#e9e6e0] text-foreground/90 dark:bg-foreground/18`}>
        Dan, Hannah and Tom. Dan&rsquo;s was due on Tuesday.
      </div>
    </div>
  )
}
