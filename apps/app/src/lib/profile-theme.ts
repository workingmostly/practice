import type { CSSProperties } from "react"


/**
 * The few ways a coach can brand their public page: an accent colour, a cover (the "background"
 * setting: its pattern, or Night for a dark page), a button
 * style and a font. Kept to presets so every combination still looks good.
 */
export const BACKGROUNDS = ["paper", "dots", "grid", "tint", "night"] as const
export const BUTTON_SHAPES = ["rounded", "square"] as const
export const BUTTON_FILLS = ["filled", "outline"] as const
export const FONTS = ["modern", "classic", "friendly"] as const
/** A pattern on the page behind the card, drawn in a faint shade of the page colour. */
export const PAGE_PATTERNS = ["plain", "dots", "grid"] as const

export type ProfileTheme = {
  accent: string
  background: (typeof BACKGROUNDS)[number]
  button_shape: (typeof BUTTON_SHAPES)[number]
  button_fill: (typeof BUTTON_FILLS)[number]
  font: (typeof FONTS)[number]
  /** A photo for the cover, in place of the pattern. The background still sets the page's colours (Night stays dark). */
  cover_url: string | null
  /** The page behind the card, in place of the background's own colour. Null: the background's. */
  page_color: string | null
  /** A pattern on the page behind the card: plain, the website hero's dots, or a grid. */
  page_pattern: (typeof PAGE_PATTERNS)[number]
  /** "Powered by Practice" under the card. Only Pro can hide it: the database says so for the public page. */
  powered_by: boolean
}

export const DEFAULT_THEME: ProfileTheme = { accent: "#111111", background: "grid", button_shape: "rounded", button_fill: "filled", font: "modern", cover_url: null, page_color: null, page_pattern: "plain", powered_by: true }

export const ACCENTS = [
  { name: "Ink", value: "#111111" },
  { name: "Ember", value: "#e8692b" },
  { name: "Forest", value: "#2f6b4f" },
  { name: "Ocean", value: "#1f5f8b" },
  { name: "Plum", value: "#6b3a6e" },
  { name: "Berry", value: "#b8325a" },
  { name: "Sand", value: "#a9824f" },
  { name: "Slate", value: "#475569" },
] as const

/** Page colours to pick from, soft enough to sit behind the card; or any colour. */
export const PAGE_COLORS = [
  { name: "Stone", value: "#e9e5de" },
  { name: "Sage", value: "#dfe6dc" },
  { name: "Mist", value: "#dde6ee" },
  { name: "Blush", value: "#f2e2de" },
  { name: "Butter", value: "#f3ecd3" },
  { name: "Lilac", value: "#e6e0ee" },
  { name: "Charcoal", value: "#2b2a28" },
] as const

export const BACKGROUND_LABEL: Record<ProfileTheme["background"], string> = { paper: "Plain", dots: "Dots", grid: "Grid", tint: "Tint", night: "Night" }
export const PAGE_PATTERN_LABEL: Record<ProfileTheme["page_pattern"], string> = { plain: "Plain", dots: "Dots", grid: "Grid" }
export const FONT_LABEL: Record<ProfileTheme["font"], string> = { modern: "Modern", classic: "Classic", friendly: "Friendly" }

const HEX = /^#[0-9a-f]{6}$/

/** Fills in anything missing or unknown with the defaults, so an old or odd value never breaks the page. */
export function normaliseTheme(t: Partial<Record<keyof ProfileTheme, unknown>> | null | undefined): ProfileTheme {
  const pick = <T extends readonly string[]>(list: T, v: unknown, d: T[number]): T[number] => (list.includes(v as string) ? (v as T[number]) : d)
  const accent = typeof t?.accent === "string" && HEX.test(t.accent.toLowerCase()) ? t.accent.toLowerCase() : DEFAULT_THEME.accent
  return {
    accent,
    background: pick(BACKGROUNDS, t?.background, DEFAULT_THEME.background),
    button_shape: pick(BUTTON_SHAPES, t?.button_shape, DEFAULT_THEME.button_shape),
    button_fill: pick(BUTTON_FILLS, t?.button_fill, DEFAULT_THEME.button_fill),
    font: pick(FONTS, t?.font, DEFAULT_THEME.font),
    cover_url: typeof t?.cover_url === "string" && t.cover_url.startsWith("https://") ? t.cover_url : null,
    page_color: typeof t?.page_color === "string" && HEX.test(t.page_color.toLowerCase()) ? t.page_color.toLowerCase() : null,
    page_pattern: pick(PAGE_PATTERNS, t?.page_pattern, DEFAULT_THEME.page_pattern),
    powered_by: t?.powered_by !== false,
  }
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two #rrggbb colours, 1 to 21. */
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

/** Ink or white, whichever reads better on the colour. */
export function textOn(hex: string) {
  return contrast(hex, "#ffffff") >= contrast(hex, "#111111") ? "#ffffff" : "#111111"
}

/**
 * Text on a filled button: white whenever it reads clearly (3:1, enough for a short bold label),
 * since white on a strong colour looks intended and dark text on orange or tan looks muddy. Only a
 * pale accent gets ink.
 */
export function buttonTextOn(hex: string) {
  return contrast(hex, "#ffffff") >= 3 ? "#ffffff" : "#111111"
}

type Palette = { page: string; card: string; strip: string; dot: string; ink: string; text: string; body: string; muted: string; line: string; line2: string; soft: string; dark: boolean }

const LIGHT: Palette = { page: "#f4f2ee", card: "#ffffff", strip: "#faf9f7", dot: "#d6d1c9", ink: "#111111", text: "#1f1e1c", body: "#57534d", muted: "#6f6b65", line: "#e2ded7", line2: "#ece9e3", soft: "#f7f6f3", dark: false }
const NIGHT: Palette = { page: "#121110", card: "#1c1b19", strip: "#21201e", dot: "#3a3835", ink: "#f4f2ee", text: "#ece9e3", body: "#c9c4bd", muted: "#a39e97", line: "#33312e", line2: "#2a2826", soft: "#232220", dark: true }

/**
 * CSS custom properties for the page. They also set the app's own colour roles inside it,
 * so shared pieces (the enquiry form's inputs and buttons) take on the coach's look and
 * don't follow the visitor's light or dark app setting.
 */
export function themeStyle(theme: ProfileTheme): CSSProperties {
  const p = theme.background === "night" ? NIGHT : LIGHT
  // A near-black accent vanishes on Night, a pale one on white: fall back to the page's ink.
  const accent = contrast(theme.accent, p.card) < 2.5 ? p.ink : theme.accent
  const onAccent = buttonTextOn(accent)
  const radius = theme.button_shape === "square" ? "3px" : "9px" // 9px: .profile__cta on the website
  const page = theme.page_color ?? p.page
  // Text sitting straight on the page (the footer) follows the page's own lightness, not the card's.
  const darkPage = textOn(page) === "#ffffff"
  return {
    "--pp-page": page,
    "--pp-page-ink": darkPage ? "#f4f2ee" : "#111111",
    "--pp-page-muted": darkPage ? "rgb(244 242 238 / .68)" : "rgb(17 17 17 / .58)",
    // The page's pattern (dots or grid lines), faint against whatever colour the page is.
    "--pp-page-dot": darkPage ? "rgb(244 242 238 / .14)" : "rgb(17 17 17 / .12)",
    "--pp-card": p.card,
    "--pp-strip": p.strip,
    "--pp-dot": p.dot,
    "--pp-body": p.body,
    "--pp-ink": p.ink,
    "--pp-text": p.text,
    "--pp-muted": p.muted,
    "--pp-line": p.line,
    "--pp-line-2": p.line2,
    "--pp-soft": p.soft,
    "--pp-accent": accent,
    "--pp-on-accent": onAccent,
    "--pp-accent-soft": `color-mix(in oklab, ${accent} ${p.dark ? 18 : 9}%, ${p.card})`,
    // The website's #f1eee9 cover, coloured by the accent (strongly for Tint).
    "--pp-cover": `color-mix(in oklab, ${accent} ${theme.background === "tint" ? 30 : theme.accent === DEFAULT_THEME.accent && !p.dark ? 0 : 16}%, ${p.dark ? "#232220" : "#f1eee9"})`,
    "--pp-radius": radius,
    "--pp-font": theme.font === "classic" ? "var(--font-profile-classic)" : theme.font === "friendly" ? "var(--font-profile-friendly)" : "var(--font-geist-sans)",
    "--background": p.card,
    "--foreground": p.text,
    "--card": p.card,
    "--card-foreground": p.text,
    "--popover": p.card,
    "--popover-foreground": p.text,
    "--primary": accent,
    "--primary-foreground": onAccent,
    "--muted": p.soft,
    "--muted-foreground": p.muted,
    "--accent": p.soft,
    "--accent-foreground": p.ink,
    "--border": p.line,
    "--input": p.line,
    "--ring": p.muted,
    "--radius": theme.button_shape === "square" ? "0.2rem" : "0.625rem",
    colorScheme: p.dark ? "dark" : "light",
  } as CSSProperties
}
