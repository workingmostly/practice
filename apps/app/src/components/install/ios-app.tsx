"use client"

import { useEffect, useState } from "react"
import { Camera, Copy, Download, FlaskConical, TabletSmartphone } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Header, PhoneStep, QrCode, readEnv, useInstallEnv } from "./install-guide"

/*
 * The iPhone and iPad app, while it's on TestFlight. Nothing offers it until NEXT_PUBLIC_TESTFLIGHT_URL is set to the public
 * link from App Store Connect. On an iPhone or iPad that link does everything, starting with getting TestFlight; on a computer
 * there's a code to scan. Never on Android.
 */
const LINK = /^https:\/\/testflight\.apple\.com\/join\/\w+$/.exec(process.env.NEXT_PUBLIC_TESTFLIGHT_URL ?? "")?.[0]
const OPEN = "practice:ios-app"

/** Whether to offer it here. Reads the browser, so not while rendering on the server. */
export const canGetIosApp = () => Boolean(LINK) && readEnv().platform !== "android"
export const getIosApp = () => {
  if (readEnv().platform === "ios") window.open(LINK, "_blank", "noopener")
  else window.dispatchEvent(new Event(OPEN))
}

/** In the practice menu. */
export function IosAppMenuItem() {
  if (useInstallEnv().platform === "android" || !LINK) return null
  return <DropdownMenuItem onSelect={getIosApp}><TabletSmartphone /> Get the iPhone app</DropdownMenuItem>
}

/** Lives once in the app layout, for a computer: scan the code to carry on on the phone. */
export function IosAppHost() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const show = () => setOpen(true)
    window.addEventListener(OPEN, show)
    return () => window.removeEventListener(OPEN, show)
  }, [])
  if (!LINK) return null
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-[540px]">
        <Header title="Get Practice for iPhone and iPad" detail="It’s an early version, so it comes through TestFlight, Apple’s app for trying new ones." />
        <div className="flex flex-col items-center gap-5 px-6 pb-2 sm:flex-row sm:items-start">
          <QrCode value={LINK} label="QR code that opens the invite on your iPhone or iPad" />
          <ol className="grid gap-3.5 text-sm">
            <PhoneStep icon={Camera} title="Scan with your iPhone or iPad">Point the camera at the code and tap the link that appears.</PhoneStep>
            <PhoneStep icon={FlaskConical} title="Get TestFlight">It’s free, from the App Store.</PhoneStep>
            <PhoneStep icon={Download} title="Install Practice">Then sign in the same way you do here.</PhoneStep>
          </ol>
        </div>
        <div className="mx-6 mt-4 mb-6 flex items-center gap-2 rounded-lg bg-muted/60 py-1.5 pr-1.5 pl-3 text-sm">
          <span className="min-w-0 flex-1 text-muted-foreground">Needs iOS or iPadOS 26.1 or later</span>
          <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(LINK).then(() => toast.success("Link copied"), () => toast.error("Couldn't copy the link. Please try again."))}><Copy /> Copy link</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** For the sidebar's card: a workout under way, on an iPad with an iPhone in front of it. */
export function IosAppArt() {
  const bar = "rounded-full bg-foreground/15"
  return (
    <div aria-hidden className="relative h-[104px] overflow-hidden bg-muted/40 bg-[radial-gradient(circle_at_1px_1px,rgba(17,17,17,.07)_1px,transparent_0)] bg-[length:10px_10px] dark:bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,.09)_1px,transparent_0)]">
      <div className="absolute top-3.5 left-3 h-[120px] w-[136px] rounded-[11px] bg-[#1b1b1c] p-[4px] shadow-[0_6px_16px_-8px_rgba(0,0,0,.4)] dark:ring-1 dark:ring-white/15">
        <div className="grid h-full grid-cols-[38px_1fr] overflow-hidden rounded-[7px] bg-background">
          <div className="grid content-start gap-[7px] border-r border-hairline bg-sidebar px-1.5 pt-2.5">{["w-5", "w-6", "w-4", "w-6"].map((w, i) => <span key={i} className={`h-[3px] ${w} ${i ? bar : "rounded-full bg-foreground/60"}`} />)}</div>
          <div className="px-2 pt-2">
            <p className="text-[7.5px] leading-none font-semibold">Bench Press</p>
            <div className="mt-2 grid gap-[6px]">{["w-8", "w-7", "w-8"].map((w, i) => <span key={i} className={`h-[3px] ${w} ${bar}`} />)}</div>
          </div>
        </div>
      </div>
      <div className="absolute top-6 right-4 h-[130px] w-[74px] rounded-[15px] bg-[#1b1b1c] p-[3px] shadow-[0_8px_18px_-8px_rgba(0,0,0,.5)] dark:ring-1 dark:ring-white/15">
        <div className="relative h-full rounded-[12px] bg-background px-[7px] pt-[13px]">
          <span className="absolute top-[4px] left-1/2 h-[5px] w-[19px] -translate-x-1/2 rounded-full bg-[#1b1b1c]" />
          <p className="text-[7.5px] leading-none font-semibold">Bench Press</p>
          <ul className="mt-[6px] grid gap-[4px] text-[7px] leading-none text-muted-foreground tabular-nums">
            {["60 kg × 8", "60 kg × 8", "62.5 kg × 6"].map((set, i) => (
              <li key={i} className="flex items-center justify-between rounded-[4px] bg-muted px-[4px] py-[3px]">
                {set}<span className={`size-[6px] rounded-full ${i < 2 ? "bg-emerald-600" : "border border-foreground/25"}`} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
