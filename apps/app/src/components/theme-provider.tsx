"use client"

import { useEffect } from "react"
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"

/**
 * Light or dark for the coach's side of Practice: their device's setting until they pick one from the menu.
 * Pages clients see (profiles, workouts, payments) are outside it and always light, as the coach designed them.
 */
export function AppTheme({ children }: { children: React.ReactNode }) {
  return <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange><TabIcon />{children}</NextThemesProvider>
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
