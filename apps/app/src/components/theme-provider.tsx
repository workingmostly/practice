"use client"

import { ThemeProvider as NextThemesProvider } from "next-themes"

/**
 * Light or dark for the coach's side of Practice: their device's setting until they pick one from the menu.
 * Pages clients see (profiles, workouts, payments) are outside it and always light, as the coach designed them.
 */
export function AppTheme({ children }: { children: React.ReactNode }) {
  return <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>{children}</NextThemesProvider>
}
