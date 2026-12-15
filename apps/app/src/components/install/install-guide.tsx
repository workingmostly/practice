"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { ArrowLeft, ArrowRight, Check, Copy, EllipsisVertical, Menu, PlusSquare, RotateCw, Share, Smartphone, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

/*
 * "Add to Home Screen": a guided walk-through, opened from the practice menu or the nudge on Home.
 * One host (in the app layout) owns the dialog; anything can open it with openInstallGuide().
 */

const OPEN = "practice:install-guide"
const PROMPT = "practice:install-prompt"
const DISMISSED = "practice:install-nudge-dismissed"

export const openInstallGuide = () => window.dispatchEvent(new Event(OPEN))

type Platform = "ios" | "android" | "desktop"
type Env = { platform: Platform; standalone: boolean; iosChrome: boolean }

/* ---------- where are we? ---------- */

const SERVER_ENV: Env = { platform: "desktop", standalone: false, iosChrome: false }
let cachedEnv: Env | null = null
function readEnv(): Env {
  if (cachedEnv) return cachedEnv
  const ua = navigator.userAgent
  // iPads ask for the desktop site, so they say "Macintosh": tell them apart by touch.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  const android = /Android/.test(ua)
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true
  cachedEnv = { platform: ios ? "ios" : android ? "android" : "desktop", standalone, iosChrome: ios && /CriOS/.test(ua) }
  return cachedEnv
}
const noSubscribe = () => () => {}
export function useInstallEnv() {
  return useSyncExternalStore(noSubscribe, readEnv, () => SERVER_ENV)
}

/* Chrome on Android offers its own install prompt; keep hold of it for the Install button. */
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let deferredPrompt: InstallPromptEvent | null = null
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault()
    deferredPrompt = e as InstallPromptEvent
    window.dispatchEvent(new Event(PROMPT))
  })
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null
    window.dispatchEvent(new Event(PROMPT))
  })
}
const subscribePrompt = (cb: () => void) => {
  window.addEventListener(PROMPT, cb)
  return () => window.removeEventListener(PROMPT, cb)
}
const usePrompt = () => useSyncExternalStore(subscribePrompt, () => deferredPrompt, () => null)

/* ---------- entry points ---------- */

/** "Add to Home Screen" in the practice menu. Hidden once Practice is opened from the home screen. */
export function InstallMenuItem() {
  const env = useInstallEnv()
  if (env.standalone) return null
  return (
    <DropdownMenuItem onSelect={() => openInstallGuide()}>
      <Smartphone /> Add to Home Screen
    </DropdownMenuItem>
  )
}

const subscribeDismissed = (cb: () => void) => {
  window.addEventListener(DISMISSED, cb)
  window.addEventListener("storage", cb)
  return () => {
    window.removeEventListener(DISMISSED, cb)
    window.removeEventListener("storage", cb)
  }
}

/** A small card on Home, for phones only, until it's used or dismissed. */
export function InstallNudge() {
  const env = useInstallEnv()
  const dismissed = useSyncExternalStore(subscribeDismissed, () => localStorage.getItem(DISMISSED) === "1", () => true)
  if (dismissed || env.standalone || env.platform === "desktop") return null
  const dismiss = () => {
    localStorage.setItem(DISMISSED, "1")
    window.dispatchEvent(new Event(DISMISSED))
  }
  return (
    <div className="flex items-center gap-3 rounded-xl border border-hairline bg-gradient-to-br from-[#F7F5F1] to-background p-3 pr-2">
      <img src="/apple-icon.png" alt="" className="size-11 shrink-0 rounded-[11px] shadow-sm ring-1 ring-black/5" />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">Put Practice on your Home Screen</div>
        <div className="text-xs text-muted-foreground">Open it in one tap, full screen, like any other app.</div>
      </div>
      <Button size="sm" onClick={() => openInstallGuide()}>Show me</Button>
      <Button size="icon-sm" variant="ghost" aria-label="Dismiss" onClick={dismiss}><X /></Button>
    </div>
  )
}

/* ---------- the guide ---------- */

/** Lives once in the app layout and shows the guide whenever something asks for it. */
export function InstallGuideHost() {
  const [open, setOpen] = useState(false)
  // Each opening starts the guide again from step one.
  const [opens, setOpens] = useState(0)
  useEffect(() => {
    const show = () => { setOpen(true); setOpens((n) => n + 1) }
    window.addEventListener(OPEN, show)
    return () => window.removeEventListener(OPEN, show)
  }, [])
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-[440px]">
        {open ? <Guide key={opens} onDone={() => setOpen(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function Guide({ onDone }: { onDone: () => void }) {
  const env = useInstallEnv()
  const [tab, setTab] = useState<"ios" | "android">(env.platform === "android" ? "android" : "ios")

  if (env.standalone) {
    return (
      <div className="grid justify-items-center gap-3 p-8 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-emerald-50 text-emerald-700"><Check /></span>
        <DialogTitle>You’re all set</DialogTitle>
        <DialogDescription>Practice is already on your Home Screen. You’re using it now.</DialogDescription>
        <Button className="mt-2" onClick={onDone}>Done</Button>
      </div>
    )
  }

  return (
    <>
      <div className="flex items-start gap-3.5 px-6 pt-6 pb-4">
        <img src="/apple-icon.png" alt="" className="size-12 shrink-0 rounded-[12px] shadow-sm ring-1 ring-black/5" />
        <div className="min-w-0 pr-6">
          <DialogTitle className="text-base">Add Practice to your Home Screen</DialogTitle>
          <DialogDescription className="mt-0.5">Open it in one tap, full screen, like any other app. It takes about 20 seconds.</DialogDescription>
        </div>
      </div>

      {env.platform === "desktop" ? <OnYourPhone /> : null}

      {env.platform === "desktop" ? (
        <div className="mx-6 mb-3 grid grid-cols-2 rounded-lg bg-muted p-0.5 text-sm">
          {(["ios", "android"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn("rounded-md py-1.5 font-medium transition-colors", tab === t ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              {t === "ios" ? "iPhone" : "Android"}
            </button>
          ))}
        </div>
      ) : null}

      {tab === "ios" ? <Steps key="ios" steps={iosSteps(env.iosChrome)} onDone={onDone} /> : <AndroidGuide onDone={onDone} />}
    </>
  )
}

function OnYourPhone() {
  const url = typeof window === "undefined" ? "app.ourpractice.co" : window.location.host
  return (
    <div className="mx-6 mb-4 flex items-center gap-3 rounded-xl border border-hairline bg-muted/40 p-3">
      <Smartphone className="size-5 shrink-0 text-muted-foreground" />
      <p className="min-w-0 flex-1 text-sm">
        Do this on your phone. Open <b className="font-medium">{url}</b> and sign in, then follow these steps.
      </p>
      <Button
        size="icon-sm"
        variant="outline"
        aria-label="Copy link"
        onClick={() => navigator.clipboard.writeText(`https://${url}`).then(() => toast.success("Link copied"))}
      >
        <Copy />
      </Button>
    </div>
  )
}

function AndroidGuide({ onDone }: { onDone: () => void }) {
  const prompt = usePrompt()
  if (prompt) {
    return (
      <div className="grid gap-4 px-6 pb-6">
        <Stage><HomeScreen /></Stage>
        <Button
          size="lg"
          onClick={async () => {
            await prompt.prompt()
            const { outcome } = await prompt.userChoice
            if (outcome === "accepted") { toast.success("Practice is on your Home Screen"); onDone() }
          }}
        >
          <PlusSquare /> Install Practice
        </Button>
      </div>
    )
  }
  return <Steps key="android" steps={ANDROID_STEPS} onDone={onDone} />
}

/* ---------- steps ---------- */

type Step = { title: string; body: React.ReactNode; art: React.ReactNode }

function iosSteps(chrome: boolean): Step[] {
  return [
    chrome
      ? { title: "Tap Share", body: <>In Chrome, tap <Share className="inline size-3.5 -translate-y-px" /> Share in the address bar at the top.</>, art: <ChromeBar /> }
      : {
          title: "Open the menu, then tap Share",
          body: <>Tap <Menu className="inline size-3.5 -translate-y-px" /> at the left of the address bar, then <b className="font-medium">Share</b>. On older iPhones, Share sits at the bottom of the screen.</>,
          art: <SafariMenu />,
        },
    { title: "Tap Add to Home Screen", body: <>Tap <b className="font-medium">View More</b> to see every option, then <b className="font-medium">Add to Home Screen</b>.</>, art: <ShareSheet /> },
    { title: "Keep it as a web app and tap Add", body: <>Leave <b className="font-medium">Open as Web App</b> switched on, so Practice opens full screen.</>, art: <AddSheet /> },
    { title: "That’s it", body: "Practice is on your Home Screen. Open it from there from now on, and you’ll stay signed in.", art: <HomeScreen /> },
  ]
}

const ANDROID_STEPS: Step[] = [
  { title: "Open Chrome’s menu", body: <>Tap <EllipsisVertical className="inline size-3.5 -translate-y-px" /> at the top right of Chrome.</>, art: <AndroidBar /> },
  { title: "Tap Add to Home screen", body: <>Some phones call it <b className="font-medium">Install app</b>. Then tap <b className="font-medium">Install</b>.</>, art: <AndroidMenu /> },
  { title: "That’s it", body: "Practice is on your Home Screen. Open it from there from now on, and you’ll stay signed in.", art: <HomeScreen /> },
]

function Steps({ steps, onDone }: { steps: Step[]; onDone: () => void }) {
  const [i, setI] = useState(0)
  const step = steps[i]
  const last = i === steps.length - 1
  return (
    <div className="grid gap-4 px-6 pb-6">
      <Stage key={i}>{step.art}</Stage>
      <div className="min-h-[76px]">
        <div className="flex items-center gap-2">
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-foreground text-[11px] font-semibold text-background">{last ? <Check className="size-3" /> : i + 1}</span>
          <h3 className="font-semibold">{step.title}</h3>
        </div>
        <p className="mt-1 pl-7 text-sm text-muted-foreground">{step.body}</p>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex flex-1 gap-1.5" aria-label={`Step ${i + 1} of ${steps.length}`}>
          {steps.map((_, j) => (
            <button
              key={j}
              aria-label={`Step ${j + 1}`}
              onClick={() => setI(j)}
              className={cn("h-1.5 rounded-full transition-all", j === i ? "w-5 bg-foreground" : "w-1.5 bg-foreground/20 hover:bg-foreground/40")}
            />
          ))}
        </div>
        {i > 0 ? <Button variant="ghost" size="sm" onClick={() => setI(i - 1)}><ArrowLeft /> Back</Button> : null}
        {last ? <Button size="sm" onClick={onDone}>Done</Button> : <Button size="sm" onClick={() => setI(i + 1)}>Next <ArrowRight /></Button>}
      </div>
    </div>
  )
}

/* ---------- little pictures of each screen ---------- */

function Stage({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative grid h-52 place-items-center overflow-hidden rounded-xl bg-gradient-to-b from-[#EFECE6] to-[#F7F5F1] ring-1 ring-black/5 animate-in fade-in-0 duration-300">
      {children}
    </div>
  )
}

/** A soft pulsing ring round the thing to tap. */
function Tap({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("relative inline-flex", className)}>
      <span aria-hidden className="absolute -inset-1.5 animate-ping rounded-full bg-[#0A84FF]/25 [animation-duration:1.6s]" />
      <span aria-hidden className="absolute -inset-1.5 rounded-full ring-2 ring-[#0A84FF]" />
      <span className="relative">{children}</span>
    </span>
  )
}

const Sheet = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("w-60 rounded-2xl bg-white/95 text-[13px] text-[#111] shadow-[0_8px_30px_rgba(0,0,0,.12)] ring-1 ring-black/5", className)}>{children}</div>
)
const Row = ({ icon, label, hot = false, muted = false }: { icon: React.ReactNode; label: string; hot?: boolean; muted?: boolean }) => (
  <div className={cn("flex items-center gap-2.5 rounded-lg px-3 py-2", hot && "bg-[#0A84FF]/10 font-medium text-[#0A6BDB] ring-1 ring-[#0A84FF]/40", muted && "opacity-40")}>
    <span className="grid size-4 place-items-center [&_svg]:size-4">{icon}</span>{label}
  </div>
)

function SafariMenu() {
  return (
    <div className="flex flex-col items-center gap-3">
      <Sheet className="w-48 p-1">
        <Row icon={<Share />} label="Share" hot />
        <Row icon={<PlusSquare />} label="Add to Bookmarks" muted />
      </Sheet>
      <div className="flex items-center gap-2 rounded-full bg-white px-3 py-2 text-[13px] shadow-[0_4px_16px_rgba(0,0,0,.1)] ring-1 ring-black/5">
        <Tap><Menu className="size-4" /></Tap>
        <span className="px-2 text-[#111]">app.ourpractice.co</span>
        <RotateCw className="size-3.5 text-[#111]/60" />
      </div>
    </div>
  )
}

function ShareSheet() {
  return (
    <Sheet className="p-1.5">
      <div className="mb-1 flex items-center gap-2 px-2 pt-1 pb-2">
        <img src="/apple-icon.png" alt="" className="size-7 rounded-md ring-1 ring-black/5" />
        <div className="leading-tight"><div className="font-medium">Practice</div><div className="text-[11px] text-[#111]/50">app.ourpractice.co</div></div>
      </div>
      <div className="rounded-xl bg-[#F2F2F4] p-1">
        <Row icon={<Copy />} label="Find on Page" muted />
        <Row icon={<PlusSquare />} label="Add to Home Screen" hot />
      </div>
    </Sheet>
  )
}

function AddSheet() {
  return (
    <Sheet className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-black/5 px-3 py-2.5">
        <X className="size-4 text-[#111]/50" />
        <span className="font-semibold">Add to Home Screen</span>
        <Tap><span className="rounded-full bg-[#0A84FF] px-2.5 py-0.5 text-[12px] font-semibold text-white">Add</span></Tap>
      </div>
      <div className="flex items-center gap-2.5 border-b border-black/5 px-3 py-2.5">
        <img src="/apple-icon.png" alt="" className="size-9 rounded-lg ring-1 ring-black/5" />
        <span className="font-medium">Practice</span>
      </div>
      <div className="flex items-center justify-between px-3 py-2.5">
        <span>Open as Web App</span>
        <span className="flex h-5 w-9 items-center justify-end rounded-full bg-[#34C759] p-0.5"><span className="size-4 rounded-full bg-white shadow" /></span>
      </div>
    </Sheet>
  )
}

function HomeScreen() {
  const tile = "size-11 rounded-[11px]"
  return (
    <div className="grid grid-cols-4 gap-3 rounded-[22px] bg-gradient-to-br from-[#5E7394] via-[#7D6F95] to-[#A88576] p-4 pb-6 shadow-inner">
      {["#9EB3CF", "#B9A9CC", "#D8B9A8", "#A9C3B4", "#C4B8D6", "#B2C6DD", "#D9C3B4"].map((c) => (
        <span key={c} className={cn(tile, "opacity-45")} style={{ background: c }} />
      ))}
      <span className="relative animate-in zoom-in-50 fade-in-0 duration-500">
        <img src="/apple-icon.png" alt="" className={cn(tile, "shadow-md")} />
        <span className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 text-[9px] font-medium text-white drop-shadow">Practice</span>
      </span>
    </div>
  )
}

function ChromeBar() {
  return (
    <div className="flex items-center gap-2 rounded-full bg-white px-3 py-2 text-[13px] shadow-[0_4px_16px_rgba(0,0,0,.1)] ring-1 ring-black/5">
      <span className="px-2 text-[#111]">app.ourpractice.co</span>
      <Tap><Share className="size-4" /></Tap>
    </div>
  )
}

function AndroidBar() {
  return (
    <div className="flex w-64 items-center gap-2 rounded-full bg-white px-3 py-2 text-[13px] shadow-[0_4px_16px_rgba(0,0,0,.1)] ring-1 ring-black/5">
      <span className="flex-1 px-1 text-[#111]">app.ourpractice.co</span>
      <Tap><EllipsisVertical className="size-4" /></Tap>
    </div>
  )
}

function AndroidMenu() {
  return (
    <Sheet className="w-52 rounded-xl p-1">
      <Row icon={<Share />} label="Share…" muted />
      <Row icon={<PlusSquare />} label="Add to Home screen" hot />
      <Row icon={<Copy />} label="Find in page" muted />
    </Sheet>
  )
}
