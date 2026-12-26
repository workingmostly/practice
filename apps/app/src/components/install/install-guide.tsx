"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import QRCode from "qrcode"
import { ArrowLeft, ArrowRight, BookOpen, Camera, Check, Compass, Copy, Ellipsis, EllipsisVertical, LogIn, Mail, Menu, Navigation, PlusSquare, Settings, Share, Smartphone, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

/*
 * "Add to Home Screen": a guided walk-through, opened from the practice menu or the nudge on Home.
 * One host (in the app layout) owns the dialog; anything can open it with openInstallGuide().
 *
 * It fits where it's opened. On a computer it's "Add to your phone": a QR code that opens Practice
 * on the phone (?install=1, kept through sign-in) and starts the guide there. On a phone it shows
 * that phone's and browser's steps only, or, inside an app's own browser (Instagram, Gmail…) that
 * can't add to the Home Screen, how to open it in the real browser first.
 */

const OPEN = "practice:install-guide"
const PROMPT = "practice:install-prompt"
const DISMISSED = "practice:install-nudge-dismissed"
/** The query that opens the guide on arrival: what the QR code on a computer links to. */
const INSTALL_PARAM = "install"

export const openInstallGuide = () => window.dispatchEvent(new Event(OPEN))

type Platform = "ios" | "android" | "desktop"
/** Which browser on a phone: Safari (or Chrome on Android), another browser, or an app's built-in one. */
type Browser = "safari" | "chrome" | "other" | "in-app"
/** legacySafari: Safari before 26, with Share in the bottom toolbar and no ⋯ menu beside the address. */
type Env = { platform: Platform; standalone: boolean; browser: Browser; legacySafari: boolean }

/* ---------- where are we? ---------- */

const SERVER_ENV: Env = { platform: "desktop", standalone: false, browser: "chrome", legacySafari: false }
let cachedEnv: Env | null = null
export function readEnv(): Env {
  if (cachedEnv) return cachedEnv
  const ua = navigator.userAgent
  // iPads ask for the desktop site, so they say "Macintosh": tell them apart by touch.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  const android = /Android/.test(ua)
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true
  // Apps that open links in their own browser, where Add to Home Screen isn't offered.
  const inApp = /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Line\/|Snapchat|TikTok|musical_ly|Twitter|GSA\/|; wv\)/.test(ua)
  const browser: Browser = inApp ? "in-app"
    : ios ? (/CriOS/.test(ua) ? "chrome" : /FxiOS|EdgiOS|OPiOS|DuckDuckGo/.test(ua) ? "other" : "safari")
    : android ? (/SamsungBrowser|Firefox|EdgA|OPR\//.test(ua) ? "other" : "chrome")
    : "chrome"
  // Safari's own version ("Version/26.0"): the iOS version in the user agent stopped changing at 18.
  const safari = Number(ua.match(/Version\/(\d+)/)?.[1] ?? 99)
  cachedEnv = { platform: ios ? "ios" : android ? "android" : "desktop", standalone, browser, legacySafari: ios && browser === "safari" && safari < 26 }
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

/**
 * In the practice menu: "Add to your phone" on a computer, "Add to Home Screen" on a phone. Hidden
 * once Practice is opened from the Home Screen.
 */
export function InstallMenuItem() {
  const env = useInstallEnv()
  if (env.standalone) return null
  return (
    <DropdownMenuItem onSelect={() => openInstallGuide()}>
      <Smartphone /> {env.platform === "desktop" ? "Add to your phone" : "Add to Home Screen"}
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

/** Whether Home has the card below. */
export function useInstallNudge() {
  const env = useInstallEnv()
  const dismissed = useSyncExternalStore(subscribeDismissed, () => localStorage.getItem(DISMISSED) === "1", () => true)
  return !dismissed && !env.standalone && env.platform !== "desktop"
}

/** A card on Home, for phones only, until it's used or dismissed: the top of a phone with Practice on it. */
export function InstallNudge() {
  const env = useInstallEnv()
  if (!useInstallNudge()) return null
  const dismiss = () => {
    localStorage.setItem(DISMISSED, "1")
    window.dispatchEvent(new Event(DISMISSED))
  }
  return (
    <div className="relative flex min-h-[132px] overflow-hidden rounded-xl border border-hairline bg-gradient-to-br from-[#F7F5F1] to-background dark:from-muted/70">
      <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-center gap-3 py-4 pr-2 pl-4">
        <div>
          <div className="text-sm font-semibold">Put Practice on your Home Screen</div>
          <div className="mt-0.5 text-xs text-muted-foreground">Open it in one tap, full screen, like any other app.</div>
        </div>
        <div className="flex items-center gap-1">
          <Button size="sm" onClick={() => openInstallGuide()}>Show me</Button>
          <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={dismiss}>Not now</Button>
        </div>
      </div>
      <PhonePeek android={env.platform === "android"} />
    </div>
  )
}

/** The top of a phone, cut off by the card's foot: status bar, apps, and Practice arriving among them. */
/**
 * The top of an iPhone peeking up from the banner's foot: the status bar either side of the Dynamic
 * Island, and a home screen in iOS's grid of four, with Practice just added (the blue dot iOS puts
 * beside a new app's name). Android gets a camera hole and no dot.
 */
function PhonePeek({ android }: { android: boolean }) {
  const label = "mt-[3px] block text-center whitespace-nowrap text-[5.5px] leading-none font-medium tracking-tight text-white [text-shadow:0_.5px_1.5px_rgba(0,0,0,.35)]"
  const icon = "relative grid size-[23px] place-items-center overflow-hidden rounded-[6px] shadow-[0_1px_2px_rgba(0,0,0,.18)]"
  const apps: { name: string; art: React.ReactNode; bg: string }[] = [
    { name: "Messages", bg: "linear-gradient(180deg,#6CF27F,#2DC445)", art: <span className="h-[11px] w-[14px] rounded-[50%] bg-white" /> },
    { name: "Calendar", bg: "#fff", art: <span className="flex flex-col items-center leading-none"><span className="text-[4px] font-bold text-[#F2443A]">MON</span><span className="mt-[1px] text-[11px] font-light text-black">9</span></span> },
    { name: "Photos", bg: "#fff", art: <span className="size-[15px] rounded-full bg-[conic-gradient(#FDC12F,#F98A2B,#F3456B,#B85CE0,#4A8DF8,#34C3E6,#5ED35A,#FDC12F)] [mask-image:radial-gradient(circle,transparent_22%,#000_24%)]" /> },
    { name: "Camera", bg: "linear-gradient(180deg,#E4E5E7,#AEB1B6)", art: <span className="grid size-[11px] place-items-center rounded-full bg-[#2b2c2e] ring-[1.5px] ring-[#5f6266]"><span className="size-[4px] rounded-full bg-[#4b5a7a]" /></span> },
    { name: "Mail", bg: "linear-gradient(180deg,#5BB4FF,#1E7CF2)", art: <Mail className="size-[13px] text-white" strokeWidth={2.2} /> },
    { name: "Practice", bg: "", art: null },
    { name: "Maps", bg: "linear-gradient(135deg,#BDEBB5 0 45%,#F5E9C9 45% 55%,#9FD3F5 55%)", art: <Navigation className="size-[10px] fill-[#1E7CF2] text-[#1E7CF2]" /> },
    { name: "Settings", bg: "linear-gradient(180deg,#A2A5AA,#7C7F85)", art: <Settings className="size-[15px] text-[#3a3b3e]" strokeWidth={2} /> },
  ]
  return (
    <div aria-hidden className="relative mt-3.5 mr-3 w-[140px] shrink-0 self-stretch">
      {/* Frame: a thin titanium edge around a black bezel, running off the bottom of the card. */}
      <div className="absolute inset-x-0 top-0 -bottom-10 rounded-t-[27px] bg-gradient-to-b from-[#E6E3DE] to-[#C9C4BC] p-[1.5px] shadow-[0_14px_28px_-14px_rgba(0,0,0,.35)]">
        <div className="h-full rounded-t-[25.5px] bg-[#0d0d0e] p-[3px] pb-0">
          <div className="relative h-full overflow-hidden rounded-t-[22.5px] bg-[radial-gradient(110%_60%_at_0%_0%,#F7C9A6_0%,transparent_60%),radial-gradient(100%_70%_at_100%_20%,#9DB9EC_0%,transparent_60%),linear-gradient(180deg,#B9A9DC,#7F95D0)]">
            {/* Status bar: the time centred in the space left of the island, the icons in the space right of it. */}
            <div className="grid h-[20px] grid-cols-[1fr_38px_1fr] items-center pt-[1px]">
              <span className="text-center text-[7.5px] font-semibold tracking-tight text-white">9:41</span>
              {android
                ? <span className="mx-auto size-[6px] rounded-full bg-black" />
                : <span className="h-[11px] rounded-full bg-black" />}
              <span className="flex items-center justify-center gap-[2.5px] text-white">
                <svg viewBox="0 0 17 11" className="h-[5px]" fill="currentColor"><rect x="0" y="7" width="3" height="4" rx=".8" /><rect x="4.5" y="5" width="3" height="6" rx=".8" /><rect x="9" y="2.5" width="3" height="8.5" rx=".8" /><rect x="13.5" y="0" width="3" height="11" rx=".8" /></svg>
                <svg viewBox="0 0 15 11" className="h-[5px]" fill="currentColor"><path d="M7.5 2.3c2.2 0 4.2.8 5.7 2.2l1.1-1.1A9.6 9.6 0 0 0 7.5.7 9.6 9.6 0 0 0 .7 3.4l1.1 1.1a8 8 0 0 1 5.7-2.2Zm0 3.2c1.3 0 2.5.5 3.4 1.3L12 5.7a6.4 6.4 0 0 0-9 0l1.1 1.1c.9-.8 2.1-1.3 3.4-1.3Zm0 3.2c.5 0 .9.2 1.2.5L7.5 10.4 6.3 9.2c.3-.3.7-.5 1.2-.5Z" /></svg>
                <span className="relative h-[5.5px] w-[10.5px] rounded-[1.8px] border-[.75px] border-white/60 p-[.75px]"><span className="block h-full w-[70%] rounded-[.8px] bg-white" /><span className="absolute top-1/2 -right-[2px] h-[2px] w-[1px] -translate-y-1/2 rounded-r-[1px] bg-white/60" /></span>
              </span>
            </div>

            <ul className="mt-[8px] grid grid-cols-4 gap-x-[7px] gap-y-[7px] px-[9.5px]">
              {apps.map((a) => (
                <li key={a.name} className="flex flex-col items-center">
                  {a.name === "Practice" ? (
                    // Grows into place with a little bounce. Scale only, no fade: if the animation never
                    // runs (reduced motion, a background tab), the icon is still there.
                    <span className="relative block animate-in zoom-in-[.4] delay-500 duration-500 fill-mode-both [animation-timing-function:cubic-bezier(.3,1.5,.5,1)]">
                      <span className="absolute -inset-[4px] rounded-[10px] bg-white/45 blur-[5px]" />
                      <img src="/apple-icon.png" alt="" className="relative block size-[23px] max-w-none rounded-[6px] shadow-[0_1px_3px_rgba(0,0,0,.25)]" />
                    </span>
                  ) : (
                    <span className={icon} style={{ background: a.bg }}>{a.art}</span>
                  )}
                  <span className={label}>
                    {a.name === "Practice" && !android ? <span className="mr-[1.5px] inline-block size-[3px] -translate-y-[.5px] rounded-full bg-[#0A84FF]" /> : null}
                    {a.name}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------- the guide ---------- */

/** Lives once in the app layout and shows the guide whenever something asks for it. */
export function InstallGuideHost() {
  const env = useInstallEnv()
  const [open, setOpen] = useState(false)
  // Each opening starts the guide again from step one.
  const [opens, setOpens] = useState(0)
  useEffect(() => {
    const show = () => { setOpen(true); setOpens((n) => n + 1) }
    window.addEventListener(OPEN, show)
    // Arrived from the QR code on a computer: open the guide, and tidy the address.
    const url = new URL(window.location.href)
    if (url.searchParams.has(INSTALL_PARAM)) {
      url.searchParams.delete(INSTALL_PARAM)
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash)
      if (!readEnv().standalone) show()
    }
    return () => window.removeEventListener(OPEN, show)
  }, [])
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {/* Wider on a computer, for the QR code beside its steps. */}
      <DialogContent className={cn("gap-0 overflow-hidden p-0", env.platform === "desktop" && !env.standalone ? "sm:max-w-[540px]" : "sm:max-w-[440px]")}>
        {open ? <Guide key={opens} onDone={() => setOpen(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function Guide({ onDone }: { onDone: () => void }) {
  const env = useInstallEnv()

  if (env.standalone) {
    return (
      <div className="grid justify-items-center gap-3 p-8 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"><Check /></span>
        <DialogTitle>You’re all set</DialogTitle>
        <DialogDescription>Practice is already on your Home Screen. You’re using it now.</DialogDescription>
        <Button className="mt-2" onClick={onDone}>Done</Button>
      </div>
    )
  }
  if (env.platform === "desktop") return <OnComputer onDone={onDone} />
  if (env.browser === "in-app") return <InAppBrowser platform={env.platform} onDone={onDone} />

  return (
    <>
      <Header title="Add Practice to your Home Screen" detail="Open it in one tap, full screen, like any other app. It takes about 20 seconds." />
      {env.platform === "ios" ? <Steps key="ios" onPhone steps={iosSteps(env.browser, env.legacySafari)} onDone={onDone} /> : <AndroidGuide browser={env.browser} onDone={onDone} />}
    </>
  )
}

export function Header({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="flex items-start gap-3.5 px-6 pt-6 pb-4">
      <img src="/apple-icon.png" alt="" className="size-12 shrink-0 rounded-[12px] shadow-sm ring-1 ring-black/5" />
      <div className="min-w-0 pr-6">
        <DialogTitle className="text-base">{title}</DialogTitle>
        <DialogDescription className="mt-0.5">{detail}</DialogDescription>
      </div>
    </div>
  )
}

/** The address the QR code opens: this app, on the phone, with the guide waiting. */
const phoneLink = () => `${window.location.origin}/home?${INSTALL_PARAM}=1`

/** A code to scan on a computer's screen, to carry on on a phone. */
export function QrCode({ value, label }: { value: string; label: string }) {
  const [svg, setSvg] = useState<string | null>(null)
  useEffect(() => {
    QRCode.toString(value, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#111111", light: "#ffffff" } }).then(setSvg)
  }, [value])
  return (
    <div className="shrink-0 rounded-xl bg-white p-3 ring-1 ring-black/10">
      {svg ? (
        <div className="size-36 [&_svg]:block [&_svg]:size-full" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />
      ) : <div className="size-36 animate-pulse rounded bg-muted" />}
    </div>
  )
}

/**
 * On a computer: scan the code to carry on on the phone, where the guide opens by itself. The steps
 * are still here for anyone who'd rather read them first.
 */
function OnComputer({ onDone }: { onDone: () => void }) {
  const [steps, setSteps] = useState<"ios" | "android" | null>(null)
  const host = window.location.host

  if (steps) {
    return (
      <>
        <Header title="Add Practice to your Home Screen" detail={`On your phone, open ${host} and sign in, then:`} />
        <div className="mx-6 mb-3 grid grid-cols-2 rounded-lg bg-muted p-0.5 text-sm">
          {(["ios", "android"] as const).map((t) => (
            <button key={t} onClick={() => setSteps(t)}
              className={cn("rounded-md py-1.5 font-medium transition-colors", steps === t ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground")}>
              {t === "ios" ? "iPhone" : "Android"}
            </button>
          ))}
        </div>
        {steps === "ios" ? <Steps key="ios" steps={iosSteps("safari", false)} onDone={onDone} /> : <Steps key="android" steps={androidSteps("chrome")} onDone={onDone} />}
      </>
    )
  }

  return (
    <>
      <Header title="Put Practice on your phone" detail="Have it on your Home Screen, one tap away, like any other app." />
      <div className="flex flex-col items-center gap-5 px-6 pb-2 sm:flex-row sm:items-start">
        <QrCode value={phoneLink()} label="QR code that opens Practice on your phone" />
        <ol className="grid gap-3.5 text-sm">
          <PhoneStep icon={Camera} title="Scan with your phone’s camera">Point it at the code and tap the link that appears.</PhoneStep>
          <PhoneStep icon={LogIn} title="Sign in">The same way you sign in here.</PhoneStep>
          <PhoneStep icon={PlusSquare} title="Add it to your Home Screen">Practice shows you how, step by step, for your phone.</PhoneStep>
        </ol>
      </div>
      <div className="mx-6 mt-4 mb-4 flex items-center gap-2 rounded-lg bg-muted/60 py-1.5 pr-1.5 pl-3 text-sm">
        <span className="min-w-0 flex-1 truncate text-muted-foreground">Or open <b className="font-medium text-foreground">{host}</b> on your phone</span>
        <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(phoneLink()).then(() => toast.success("Link copied"))}><Copy /> Copy link</Button>
      </div>
      <div className="flex items-center gap-2 border-t border-hairline px-6 py-3">
        <Button variant="link" size="sm" className="-ml-3 text-muted-foreground" onClick={() => setSteps("ios")}>See the steps here</Button>
        <Button size="sm" className="ml-auto" onClick={onDone}>Done</Button>
      </div>
    </>
  )
}

export function PhoneStep({ icon: Icon, title, children }: { icon: typeof Camera; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-hairline bg-muted text-muted-foreground"><Icon className="size-4" /></span>
      <div>
        <div className="font-medium">{title}</div>
        <div className="text-muted-foreground">{children}</div>
      </div>
    </li>
  )
}

/** Inside an app's own browser, where Add to Home Screen isn't offered: open it in the real one first. */
function InAppBrowser({ platform, onDone }: { platform: Platform; onDone: () => void }) {
  const real = platform === "ios" ? "Safari" : "Chrome"
  return (
    <>
      <Header title={`Open Practice in ${real} first`} detail={`You’re in another app’s browser, which can’t add Practice to your Home Screen. ${real} can.`} />
      <div className="grid gap-4 px-6 pb-6">
        <ol className="grid gap-3.5 text-sm">
          <PhoneStep icon={EllipsisVertical} title={`Open this page in ${real}`}>
            Tap the app’s <b className="font-medium">⋯</b> or share menu and choose <b className="font-medium">Open in {platform === "ios" ? "Safari" : "browser"}</b>. Or copy the link and paste it into {real}.
          </PhoneStep>
          <PhoneStep icon={Compass} title="Come back here">Open the practice menu and tap Add to Home Screen. You’ll see the steps for {real}.</PhoneStep>
        </ol>
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => navigator.clipboard.writeText(phoneLink()).then(() => toast.success("Link copied. Paste it into " + real))}><Copy /> Copy link</Button>
          <Button className="flex-1" onClick={onDone}>Done</Button>
        </div>
      </div>
    </>
  )
}

function AndroidGuide({ browser, onDone }: { browser: Browser; onDone: () => void }) {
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
  return <Steps key="android" onPhone steps={androidSteps(browser)} onDone={onDone} />
}

/* ---------- steps ---------- */

/** One thing to tap. `short` is its line in the overview and the recap. */
type Step = { title: string; short: React.ReactNode; body: React.ReactNode; art: React.ReactNode }

const i3 = "inline size-3.5 -translate-y-px"
const More = () => <span className="inline-flex -translate-y-px items-center"><Ellipsis className="size-3.5" /></span>

function iosSteps(browser: Browser, legacy: boolean): Step[] {
  const addToHome: Step = {
    title: "Tap Add to Home Screen", short: <>Tap <b className="font-medium">Add to Home Screen</b></>,
    body: <>Scroll down the list of actions to find it. If it isn’t there, tap <b className="font-medium">View More</b>.</>, art: <ShareSheet />,
  }
  if (browser === "chrome") return [
    { title: "Tap Share", short: <>Tap <Share className={i3} /> in the address bar</>, body: <>It’s in the address bar at the top of Chrome, on the right.</>, art: <ChromeBar /> },
    addToHome,
    { title: "Tap Add", short: <>Tap <b className="font-medium">Add</b></>, body: "At the top right.", art: <AddSheet webApp={false} /> },
  ]
  if (browser === "other") return [
    { title: "Tap Share", short: <>Tap <Share className={i3} /> Share</>, body: <>It’s in your browser’s toolbar. If you can’t find Add to Home Screen next, open this page in Safari instead.</>, art: <ChromeBar /> },
    addToHome,
    { title: "Tap Add", short: <>Tap <b className="font-medium">Add</b></>, body: "At the top right.", art: <AddSheet webApp={false} /> },
  ]
  if (legacy) return [
    { title: "Tap Share", short: <>Tap <Share className={i3} /> at the bottom</>, body: <>It’s in the middle of the toolbar at the bottom of Safari. Can’t see the toolbar? Scroll up a little.</>, art: <LegacyToolbar /> },
    addToHome,
    { title: "Tap Add", short: <>Tap <b className="font-medium">Add</b></>, body: "At the top right. Practice will open full screen from your Home Screen.", art: <AddSheet webApp={false} /> },
  ]
  return [
    { title: "Tap ⋯ beside the address", short: <>Tap <More /> beside the address</>, body: <>At the bottom of Safari, to the right of the address.</>, art: <SafariBar /> },
    { title: "Tap Share", short: <>Tap <b className="font-medium">Share</b></>, body: "It’s at the top of the menu that opens.", art: <SafariMenu /> },
    addToHome,
    { title: "Tap Add", short: <>Leave <b className="font-medium">Open as Web App</b> on, tap <b className="font-medium">Add</b></>, body: <>Leave <b className="font-medium">Open as Web App</b> switched on, so Practice opens full screen, then tap <b className="font-medium">Add</b> at the top right.</>, art: <AddSheet webApp /> },
  ]
}

function androidSteps(browser: Browser): Step[] {
  return [
    browser === "chrome"
      ? { title: "Open Chrome’s menu", short: <>Tap <EllipsisVertical className={i3} /> at the top right</>, body: <>Tap <EllipsisVertical className={i3} /> at the top right of Chrome.</>, art: <AndroidBar /> }
      : { title: "Open your browser’s menu", short: <>Open your browser’s menu</>, body: <>Tap <EllipsisVertical className={i3} /> or <Menu className={i3} />. In Samsung Internet it’s at the bottom right.</>, art: <AndroidBar /> },
    { title: "Tap Add to Home screen", short: <>Tap <b className="font-medium">Add to Home screen</b></>, body: <>Some phones call it <b className="font-medium">Install app</b> or <b className="font-medium">Add page to</b>.</>, art: <AndroidMenu /> },
    { title: "Tap Install", short: <>Tap <b className="font-medium">Install</b></>, body: <>If it asks, choose <b className="font-medium">Install</b> rather than Create shortcut, so Practice opens full screen.</>, art: <AndroidInstall /> },
  ]
}

/**
 * The steps, one at a time with a picture of each. On a phone it starts with all of them in a list,
 * and ends with them again: once the browser's menu opens it covers this guide, so look first.
 */
function Steps({ steps, onDone, onPhone = false }: { steps: Step[]; onDone: () => void; onPhone?: boolean }) {
  const [i, setI] = useState(onPhone ? -1 : 0)

  if (i === -1) {
    return (
      <div className="grid gap-4 px-6 pb-6">
        <Recap steps={steps} />
        <p className="text-sm text-muted-foreground">Have a look through first: once the menu opens, it covers this guide.</p>
        <div className="grid gap-2">
          <Button onClick={() => setI(0)}>Show me each step <ArrowRight /></Button>
          <Button variant="ghost" onClick={onDone}>I’ve got it</Button>
        </div>
      </div>
    )
  }

  const last: Step = onPhone
    ? { title: "Your turn", short: null, body: "Close this, then start with step 1.", art: <Recap steps={steps} className="w-[calc(100%-2rem)] bg-background/80" /> }
    : { title: "That’s it", short: null, body: "Practice is on your Home Screen. Open it from there from now on, and you’ll stay signed in.", art: <HomeScreen /> }
  return <Slides slides={[...steps, last]} i={i} setI={setI} onDone={onDone} onPhone={onPhone} />
}

/**
 * The steps side by side in a track that snaps: swipe (or scroll) between them, or use Back and Next.
 * Being one row, every step is as tall as the tallest, so the buttons never jump.
 */
function Slides({ slides, i, setI, onDone, onPhone }: { slides: Step[]; i: number; setI: (i: number) => void; onDone: () => void; onPhone: boolean }) {
  const track = useRef<HTMLDivElement>(null)
  const end = slides.length - 1
  // Buttons and dots scroll the track; a swipe moves the track, and the step follows it.
  const go = (n: number) => {
    const el = track.current
    if (el) el.scrollTo({ left: n * el.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
    setI(n)
  }
  const onScroll = () => {
    const el = track.current
    if (!el) return
    const n = Math.round(el.scrollLeft / el.clientWidth)
    if (n !== i && n >= 0 && n <= end) setI(n)
  }
  // Opening on a later step (Back from the overview never does, but be safe): start there.
  useEffect(() => {
    const el = track.current
    if (el) el.scrollLeft = i * el.clientWidth
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="grid gap-4 pb-6">
      <div
        ref={track}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-roledescription="carousel"
      >
        {slides.map((step, n) => (
          <section
            key={n}
            aria-roledescription="slide"
            aria-label={`${n + 1} of ${slides.length}`}
            aria-hidden={n !== i}
            inert={n !== i}
            className="grid w-full shrink-0 snap-center snap-always content-start gap-4 px-6"
          >
            <Stage>{step.art}</Stage>
            <div>
              <div className="flex items-center gap-2">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-foreground text-[11px] font-semibold text-background">{n === end ? <Check className="size-3" /> : n + 1}</span>
                <h3 className="font-semibold">{step.title}</h3>
              </div>
              <p className="mt-1 pl-7 text-sm text-muted-foreground">{step.body}</p>
            </div>
          </section>
        ))}
      </div>
      <div className="flex items-center gap-2 px-6">
        <div className="flex flex-1 gap-1.5" aria-label={`Step ${i + 1} of ${slides.length}`}>
          {slides.map((_, j) => (
            <button
              key={j}
              aria-label={j === end ? "Last step" : `Step ${j + 1}`}
              onClick={() => go(j)}
              className={cn("h-1.5 rounded-full transition-all", j === i ? "w-5 bg-foreground" : "w-1.5 bg-foreground/20 hover:bg-foreground/40")}
            />
          ))}
        </div>
        {i > 0 || onPhone ? <Button variant="ghost" size="sm" onClick={() => (i > 0 ? go(i - 1) : setI(-1))}><ArrowLeft /> Back</Button> : null}
        {i === end
          ? <Button size="sm" onClick={onDone}>{onPhone ? "Close and start" : "Done"}</Button>
          : <Button size="sm" onClick={() => go(i + 1)}>Next <ArrowRight /></Button>}
      </div>
    </div>
  )
}

/** Every step on one card, numbered. */
function Recap({ steps, className }: { steps: Step[]; className?: string }) {
  return (
    <ol className={cn("grid gap-2 rounded-xl border border-hairline bg-muted/40 p-3 text-sm", className)}>
      {steps.map((s, j) => (
        <li key={j} className="flex items-center gap-2.5">
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-foreground text-[11px] font-semibold text-background">{j + 1}</span>
          <span>{s.short}</span>
        </li>
      ))}
    </ol>
  )
}

/* ---------- little pictures of each screen ---------- */

function Stage({ children }: { children?: React.ReactNode }) {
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

/** Safari's bottom bar since iOS 26: back, the address, and ⋯. */
function SafariBar({ hot = true }: { hot?: boolean }) {
  return (
    <div className="flex w-64 items-center gap-2 text-[13px] text-[#111]">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white shadow-[0_4px_16px_rgba(0,0,0,.1)] ring-1 ring-black/5"><ArrowLeft className="size-4" /></span>
      <span className="flex h-9 min-w-0 flex-1 items-center justify-center rounded-full bg-white px-3 shadow-[0_4px_16px_rgba(0,0,0,.1)] ring-1 ring-black/5">app.ourpractice.co</span>
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white shadow-[0_4px_16px_rgba(0,0,0,.1)] ring-1 ring-black/5">
        {hot ? <Tap><Ellipsis className="size-4" /></Tap> : <Ellipsis className="size-4" />}
      </span>
    </div>
  )
}

function SafariMenu() {
  return (
    <div className="flex flex-col items-end gap-2">
      <Sheet className="w-44 p-1">
        <Row icon={<Share />} label="Share" hot />
        <Row icon={<PlusSquare />} label="Add to Bookmarks" muted />
        <Row icon={<Copy />} label="Copy" muted />
      </Sheet>
      <SafariBar hot={false} />
    </div>
  )
}

/** Safari before iOS 26: a toolbar along the bottom with Share in the middle. */
function LegacyToolbar() {
  return (
    <div className="grid w-64 gap-2 text-[13px] text-[#111]">
      <div className="flex h-9 items-center justify-center rounded-xl bg-white shadow-[0_4px_16px_rgba(0,0,0,.1)] ring-1 ring-black/5">app.ourpractice.co</div>
      <div className="flex items-center justify-around rounded-xl bg-white/80 py-2 text-[#0A84FF]">
        <ArrowLeft className="size-4" /><ArrowRight className="size-4 opacity-40" /><Tap><Share className="size-4" /></Tap><BookOpen className="size-4" /><Copy className="size-4" />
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

function AddSheet({ webApp }: { webApp: boolean }) {
  return (
    <Sheet className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-black/5 px-3 py-2.5">
        <X className="size-4 text-[#111]/50" />
        <span className="font-semibold">Add to Home Screen</span>
        <Tap><span className="rounded-full bg-[#0A84FF] px-2.5 py-0.5 text-[12px] font-semibold text-white">Add</span></Tap>
      </div>
      <div className={cn("flex items-center gap-2.5 px-3 py-2.5", webApp && "border-b border-black/5")}>
        <img src="/apple-icon.png" alt="" className="size-9 rounded-lg ring-1 ring-black/5" />
        <span className="font-medium">Practice</span>
      </div>
      {webApp ? (
        <div className="flex items-center justify-between px-3 py-2.5">
          <span>Open as Web App</span>
          <span className="flex h-5 w-9 items-center justify-end rounded-full bg-[#34C759] p-0.5"><span className="size-4 rounded-full bg-white shadow" /></span>
        </div>
      ) : null}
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

function AndroidInstall() {
  return (
    <Sheet className="w-56 rounded-[20px] p-4">
      <div className="flex items-center gap-2.5">
        <img src="/apple-icon.png" alt="" className="size-9 rounded-full ring-1 ring-black/5" />
        <div className="leading-tight"><div className="font-medium">Install app</div><div className="text-[11px] text-[#111]/50">Practice</div></div>
      </div>
      <div className="mt-4 flex justify-end gap-3 text-[12px] font-medium text-[#0B57D0]">
        <span className="opacity-60">Cancel</span>
        <Tap><span className="rounded-full bg-[#0B57D0] px-3 py-1 text-white">Install</span></Tap>
      </div>
    </Sheet>
  )
}
