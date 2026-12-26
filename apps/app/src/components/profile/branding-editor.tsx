"use client"

import { useSyncExternalStore, useTransition } from "react"
import { Check, ImagePlus, Loader2 } from "lucide-react"
import { useTheme } from "next-themes"
import { toast } from "sonner"
import { uploadImage } from "@/app/(app)/profile/actions"
import { Input } from "@/components/ui/input"
import { ACCENTS, APPEARANCE_LABEL, APPEARANCES, BACKGROUND_LABEL, BACKGROUNDS, FONT_LABEL, FONTS, PAGE_COLORS, PAGE_PATTERN_LABEL, PAGE_PATTERNS, pageColour, textOn, themeStyle, type ProfileTheme } from "@/lib/profile-theme"
import { cn } from "@/lib/utils"
import { profileFontVars } from "./profile-fonts"

const lines = (c: string, size: number) => ({ backgroundImage: `linear-gradient(${c} 1px, transparent 1px), linear-gradient(90deg, ${c} 1px, transparent 1px)`, backgroundSize: `${size}px ${size}px` })
const dots = (c: string, size: number) => ({ backgroundImage: `radial-gradient(${c} 1px, transparent 1.2px)`, backgroundSize: `${size}px ${size}px` })

/** A cover, small, in the colours the profile will really have. */
function coverSwatch(theme: ProfileTheme, background: ProfileTheme["background"], dark: boolean): React.CSSProperties {
  const c = themeStyle({ ...theme, background }, dark)
  return { backgroundColor: c["--pp-cover"], ...(background === "dots" ? dots(c["--pp-dot"], 7) : background === "grid" ? lines(c["--pp-line"], 9) : {}) }
}

const noChange = () => () => {}
/** Whether the profile is dark right now: picked, or on System with the dashboard dark. Light until the page has loaded, as the server can't know. */
function useProfileDark(appearance: ProfileTheme["appearance"]) {
  const { resolvedTheme } = useTheme()
  const loaded = useSyncExternalStore(noChange, () => true, () => false)
  return appearance === "dark" || (appearance === "system" && loaded && resolvedTheme === "dark")
}

const FONT_FAMILY: Record<ProfileTheme["font"], string> = {
  modern: "var(--font-geist-sans)",
  classic: "var(--font-profile-classic)",
  friendly: "var(--font-profile-friendly)",
}

/** The few branding choices: light or dark, accent colour, cover, page colour, buttons and font. */
export function BrandingEditor({ theme, onChange }: { theme: ProfileTheme; onChange: (patch: Partial<ProfileTheme>) => void }) {
  const dark = useProfileDark(theme.appearance)
  const card = themeStyle(theme, dark)["--pp-card"]
  const [uploading, startUpload] = useTransition()
  const custom = !ACCENTS.some((a) => a.value === theme.accent)
  // Typed colour codes apply when you leave the field or press Enter; anything that isn't one is put back.
  const commitHex = (el: HTMLInputElement) => {
    const v = el.value.trim().toLowerCase().replace(/^([0-9a-f]{6})$/, "#$1")
    if (/^#[0-9a-f]{6}$/.test(v)) onChange({ accent: v })
    else el.value = theme.accent
  }
  return (
    <div className={cn(profileFontVars, "grid gap-5")}>
      <Row label="Light or dark" hint={theme.appearance === "system" ? "Matches each visitor’s device." : "For everyone who visits."}>
        <Segmented value={theme.appearance} onChange={(v) => onChange({ appearance: v })} options={APPEARANCES.map((a) => [a, APPEARANCE_LABEL[a]])} />
      </Row>

      <Row label="Accent colour" hint="Your main button and the cover.">
        <div className="flex flex-wrap items-center gap-2">
          {ACCENTS.map((a) => (
            <button
              key={a.value}
              type="button"
              aria-label={a.name}
              aria-pressed={theme.accent === a.value}
              title={a.name}
              onClick={() => onChange({ accent: a.value })}
              className="grid size-8 place-items-center rounded-full ring-offset-2 ring-offset-background outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-foreground"
              style={{ background: a.value }}
            >
              {theme.accent === a.value ? <Check className="size-4 text-white mix-blend-difference" /> : null}
            </button>
          ))}
          <label className={cn("relative flex h-8 items-center gap-2 rounded-full border border-input pr-1 pl-1", custom && "ring-2 ring-foreground ring-offset-2 ring-offset-background")}>
            <input
              type="color"
              aria-label="Custom colour"
              value={theme.accent}
              onChange={(e) => onChange({ accent: e.target.value.toLowerCase() })}
              className="size-6 cursor-pointer rounded-full border-0 bg-transparent p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
            />
            <Input
              key={theme.accent}
              aria-label="Accent colour code"
              defaultValue={theme.accent}
              onBlur={(e) => commitHex(e.currentTarget)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commitHex(e.currentTarget) } }}
              className="h-6 w-[74px] border-0 px-0 font-mono text-xs shadow-none focus-visible:ring-0"
              maxLength={7}
            />
          </label>
        </div>
      </Row>

      <Row label="Cover">
        <div className="grid grid-cols-3 gap-2 @md:grid-cols-5">
          {BACKGROUNDS.map((b) => (
            <button
              key={b}
              type="button"
              aria-pressed={!theme.cover_url && theme.background === b}
              // A pattern replaces the photo.
              onClick={() => onChange({ background: b, cover_url: null })}
              className="group grid gap-1.5 text-center text-xs outline-none"
            >
              <span
                className="block h-12 rounded-lg border border-hairline ring-offset-2 ring-offset-background group-focus-visible:ring-2 group-focus-visible:ring-ring group-aria-pressed:ring-2 group-aria-pressed:ring-foreground"
                style={coverSwatch(theme, b, dark)}
              >
                <span className="mx-auto mt-3 block h-6 w-2/3 rounded-t-md" style={{ background: card }} />
              </span>
              <span className={!theme.cover_url && theme.background === b ? "font-medium" : "text-muted-foreground"}>{BACKGROUND_LABEL[b]}</span>
            </button>
          ))}

          {/* Your own photo: click to choose one, or to change it. */}
          <label
            className="group grid cursor-pointer gap-1.5 text-center text-xs outline-none"
            title={theme.cover_url ? "Change photo" : "Upload a photo"}
          >
            <span
              className={cn(
                "relative grid h-12 place-items-center overflow-hidden rounded-lg border border-dashed border-input bg-muted/40 text-muted-foreground ring-offset-2 ring-offset-background group-has-[:focus-visible]:ring-2 group-has-[:focus-visible]:ring-ring",
                theme.cover_url && "border-solid border-hairline ring-2 ring-foreground",
              )}
            >
              {theme.cover_url ? <img src={theme.cover_url} alt="" className="absolute inset-0 size-full object-cover" /> : null}
              {uploading ? <Loader2 className="relative size-4 animate-spin" /> : theme.cover_url ? null : <ImagePlus className="size-4" />}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                aria-label="Upload a cover photo"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ""
                  if (!file) return
                  const fd = new FormData()
                  fd.set("file", file)
                  fd.set("kind", "cover")
                  startUpload(async () => {
                    const res = await uploadImage(fd)
                    if (res.error) toast.error(res.error)
                    else onChange({ cover_url: res.url! })
                  })
                }}
              />
            </span>
            <span className={theme.cover_url ? "font-medium" : "text-muted-foreground"}>Photo</span>
          </label>
        </div>
        {theme.cover_url ? (
          <p className="text-xs text-muted-foreground">
            A wide photo works best: it fills the top of the card and is cropped to fit.{" "}
            <button type="button" className="hover:text-foreground hover:underline" onClick={() => onChange({ cover_url: null })}>Remove photo</button>
          </p>
        ) : null}
      </Row>

      <PageColourRow theme={theme} dark={dark} onChange={onChange} />
      <PagePatternRow theme={theme} dark={dark} card={card} onChange={onChange} />

      <div className="grid gap-5 @md:grid-cols-2">
        <Row label="Button corners">
          <Segmented value={theme.button_shape} onChange={(v) => onChange({ button_shape: v })} options={[["rounded", "Rounded"], ["square", "Square"]]} />
        </Row>
        <Row label="Button style">
          <Segmented value={theme.button_fill} onChange={(v) => onChange({ button_fill: v })} options={[["filled", "Filled"], ["outline", "Outline"]]} />
        </Row>
      </div>

      <Row label="Font">
        <div className="grid grid-cols-3 gap-2">
          {FONTS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={theme.font === f}
              onClick={() => onChange({ font: f })}
              className="grid gap-0.5 rounded-lg border border-hairline px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-foreground aria-pressed:ring-1 aria-pressed:ring-foreground"
            >
              <span className="text-xl leading-none font-semibold" style={{ fontFamily: FONT_FAMILY[f] }}>Aa</span>
              <span className="text-xs text-muted-foreground">{FONT_LABEL[f]}</span>
            </button>
          ))}
        </div>
      </Row>
    </div>
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <div className="text-sm font-medium">{label}{hint ? <span className="font-normal text-muted-foreground"> · {hint}</span> : null}</div>
      {children}
    </div>
  )
}

function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="flex rounded-lg border border-hairline p-0.5" role="radiogroup">
      {options.map(([v, l]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={cn("flex-1 rounded-md py-1.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring", value === v ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}
        >
          {l}
        </button>
      ))}
    </div>
  )
}

/**
 * The colour of the page around the card. Default follows light or dark; a preset or any colour replaces it, and the text under the card adjusts to stay readable.
 */
function PageColourRow({ theme, dark, onChange }: { theme: ProfileTheme; dark: boolean; onChange: (patch: Partial<ProfileTheme>) => void }) {
  const themeDefault = pageColour({ page_color: null }, dark)
  const current = theme.page_color ?? themeDefault
  const custom = theme.page_color !== null && !PAGE_COLORS.some((c) => c.value === theme.page_color)
  const commitHex = (el: HTMLInputElement) => {
    const v = el.value.trim().toLowerCase().replace(/^([0-9a-f]{6})$/, "#$1")
    if (/^#[0-9a-f]{6}$/.test(v)) onChange({ page_color: v })
    else el.value = current
  }
  const swatch = "grid size-8 place-items-center rounded-full border border-black/10 dark:border-white/15 ring-offset-2 ring-offset-background outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-foreground"
  return (
    <Row label="Page colour" hint={theme.page_color && theme.appearance !== "light" ? "Behind the card. Deeper in dark mode." : "Behind the card."}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label="Default" title="Default" aria-pressed={theme.page_color === null} onClick={() => onChange({ page_color: null })} className={cn(swatch, "relative overflow-hidden")} style={{ background: themeDefault }}>
          {theme.page_color === null ? <Check className="size-4 text-white mix-blend-difference" /> : <span className="text-[9px] font-medium" style={{ color: dark ? "#a39e97" : "#6f6b65" }}>Auto</span>}
        </button>
        {PAGE_COLORS.map((c) => (
          <button key={c.value} type="button" aria-label={c.name} title={c.name} aria-pressed={theme.page_color === c.value} onClick={() => onChange({ page_color: c.value })} className={swatch} style={{ background: pageColour({ page_color: c.value }, dark) }}>
            {theme.page_color === c.value ? <Check className="size-4 text-white mix-blend-difference" /> : null}
          </button>
        ))}
        <label className={cn("relative flex h-8 items-center gap-2 rounded-full border border-input pr-1 pl-1", custom && "ring-2 ring-foreground ring-offset-2 ring-offset-background")}>
          <input
            type="color"
            aria-label="Custom page colour"
            value={current}
            onChange={(e) => onChange({ page_color: e.target.value.toLowerCase() })}
            className="size-6 cursor-pointer rounded-full border-0 bg-transparent p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border [&::-webkit-color-swatch]:border-black/10 [&::-webkit-color-swatch-wrapper]:p-0"
          />
          <Input
            key={current}
            aria-label="Page colour code"
            defaultValue={current}
            onBlur={(e) => commitHex(e.currentTarget)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commitHex(e.currentTarget) } }}
            className="h-6 w-[74px] border-0 px-0 font-mono text-xs shadow-none focus-visible:ring-0"
            maxLength={7}
          />
        </label>
      </div>
    </Row>
  )
}

/** The page behind the card: plain, dots or a grid, shown in the page colour picked above. */
function PagePatternRow({ theme, dark, card, onChange }: { theme: ProfileTheme; dark: boolean; card: string; onChange: (patch: Partial<ProfileTheme>) => void }) {
  const backgroundColor = pageColour(theme, dark)
  const mark = textOn(backgroundColor) === "#ffffff" ? "rgb(244 242 238 / .22)" : "rgb(17 17 17 / .16)"
  const look: Record<ProfileTheme["page_pattern"], React.CSSProperties> = { plain: { backgroundColor }, dots: { backgroundColor, ...dots(mark, 7) }, grid: { backgroundColor, ...lines(mark, 9) } }
  return (
    <Row label="Page background" hint="Behind the card.">
      <div className="grid grid-cols-3 gap-2 @md:grid-cols-6">
        {PAGE_PATTERNS.map((p) => (
          <button key={p} type="button" aria-pressed={theme.page_pattern === p} onClick={() => onChange({ page_pattern: p })} className="group grid gap-1.5 text-center text-xs outline-none">
            <span
              className="block h-12 rounded-lg border border-hairline ring-offset-2 ring-offset-background group-focus-visible:ring-2 group-focus-visible:ring-ring group-aria-pressed:ring-2 group-aria-pressed:ring-foreground"
              style={look[p]}
            >
              <span className="mx-auto mt-3 block h-6 w-1/2 rounded-t-md" style={{ background: card }} />
            </span>
            <span className={theme.page_pattern === p ? "font-medium" : "text-muted-foreground"}>{PAGE_PATTERN_LABEL[p]}</span>
          </button>
        ))}
      </div>
    </Row>
  )
}
