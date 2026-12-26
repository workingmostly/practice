"use client"

import { useEffect } from "react"
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"

/**
 * Light or dark for the coach's side of Practice: their device's setting until they pick one from the menu.
 * A client's training and food diary follow their phone (ClientTheme, below). Profiles, payments, waivers and shared
 * folders are light or dark as the coach picked for their profile (lib/profile-theme.ts).
 */
export function AppTheme({ children }: { children: React.ReactNode }) {
  return <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange><TabIcon /><ShareTheme />{children}</NextThemesProvider>
}

/** The same for a client's training and food diary. There's no menu there, so it's whatever their phone is set to. */
export function ClientTheme({ children }: { children: React.ReactNode }) {
  return <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange><TabIcon />{children}</NextThemesProvider>
}

/**
 * Tells the help centre, which is on www.ourpractice.co and can't read this site's storage, which theme they've picked
 * (help/build.mjs reads it). System needs no cookie. Skipped on coaches' own domains, where there's no help centre.
 */
function ShareTheme() {
  const { theme } = useTheme()
  useEffect(() => {
    const host = window.location.hostname
    const ours = host.endsWith(".ourpractice.co")
    if (!theme || (!ours && host !== "localhost")) return
    const picked = theme === "light" || theme === "dark"
    document.cookie = `practice-theme=${picked ? theme : ""}; path=/; max-age=${picked ? 31536000 : 0}; samesite=lax${ours ? "; domain=ourpractice.co; secure" : ""}`
  }, [theme])
  return null
}

const DARK_ICON = "/icons/tab-dark.svg"

/**
 * The browser tab's icon follows the theme. It's done here, not with a media query in the icon, because
 * the theme can be picked in the menu and differ from the device's. Next writes the icon's <link> and can
 * write it again when the page changes, so this watches for that.
 */
function TabIcon() {
  const { resolvedTheme } = useTheme()
  useEffect(() => {
    if (resolvedTheme !== "dark") return
    const lights = new Map<HTMLLinkElement, string>()
    const apply = () => {
      for (const link of document.head.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')) {
        const href = link.getAttribute("href") ?? ""
        if (href === DARK_ICON) continue
        lights.set(link, href)
        link.setAttribute("href", DARK_ICON)
      }
    }
    apply()
    const watch = new MutationObserver(apply)
    watch.observe(document.head, { childList: true, subtree: true, attributeFilter: ["href"] })
    return () => {
      watch.disconnect()
      for (const [link, href] of lights) link.setAttribute("href", href)
    }
  }, [resolvedTheme])
  return null
}
