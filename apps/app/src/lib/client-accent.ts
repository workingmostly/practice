import { buttonTextOn, contrast } from "@/lib/profile-theme"

/** The dark theme's page and text colours (globals.css). */
const DARK_PAGE = "#1a1918", DARK_INK = "#ece9e3"

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** The coach's colour on a dark page: lightened until it can be seen, or the page's ink if it's near enough black or grey. */
export function accentOnDark(accent: string) {
  if (contrast(accent, DARK_PAGE) >= 3) return accent
  const from = channels(accent)
  if (Math.max(...from) - Math.min(...from) < 24) return DARK_INK
  for (let by = 0.05; by < 1; by += 0.05) {
    const lighter = `#${from.map((c) => Math.round(c + (255 - c) * by).toString(16).padStart(2, "0")).join("")}`
    if (contrast(lighter, DARK_PAGE) >= 3) return lighter
  }
  return DARK_INK
}

/** For an element with the `client-accent` class (globals.css), which picks the light or dark pair. */
export function clientAccent(accent = "#111111") {
  const dark = accentOnDark(accent)
  return { "--accent-light": accent, "--on-accent-light": buttonTextOn(accent), "--accent-dark": dark, "--on-accent-dark": buttonTextOn(dark) } as React.CSSProperties
}
