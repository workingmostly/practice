import { drawFigure, poseByName, poseFor, type Figure, type Shape } from "@/lib/exercises/figure"
import { drawMotion, drawMuscles, motionBox, motionFor, motionTiming } from "@/lib/exercises/motion"
import type { Exercise } from "@/lib/exercises/types"

/**
 * The exercise drawings, for the iPhone app to draw itself: the same shapes as the website's, in a square 100 across,
 * with colours a phone can read.
 */
export type PhoneShape = { t: Shape["t"]; /** The numbers for that shape, in order: see `numbers`. */ n: number[]; fill?: string; stroke?: string; outline?: true }
export type PhoneFigure = { bg: string; outline: number; shapes: PhoneShape[] }

const round = (n: number) => Math.round(n * 10) / 10

/** "oklch(0.68 0.135 45)" as "D98A63". */
export function hex(color: string) {
  const m = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(color)
  if (!m) return color.replace("#", "")
  const [L, C, H] = m.slice(1).map(Number)
  const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s]
    .map((v) => { const c = Math.min(1, Math.max(0, v)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0") })
    .join("").toUpperCase()
}

function numbers(s: Shape) {
  switch (s.t) {
    case "cap": return [...s.a, ...s.b, s.ra, s.rb]
    case "circle": return [...s.c, s.r, s.sw ?? 0]
    case "rect": return [...s.c, s.w, s.h, s.r, s.angle]
    case "line": return [...s.a, ...s.b, s.w]
    case "ellipse": return [...s.c, s.rx, s.ry]
  }
}

const toPhone = (f: Figure): PhoneFigure => ({
  bg: hex(f.bg), outline: round(f.outline),
  shapes: f.shapes.map((s) => ({
    t: s.t, n: numbers(s).map(round),
    ...("fill" in s ? { fill: hex(s.fill) } : {}), ...("stroke" in s && s.stroke ? { stroke: hex(s.stroke) } : {}), ...("outline" in s && s.outline ? { outline: true as const } : {}),
  })),
})

/** Its picture, or null for a coach's own exercise whose name doesn't say what it is. */
export function phoneFigure(ex: Exercise): PhoneFigure | null {
  const pose = ex.custom ? poseByName(ex.name) : poseFor(ex)
  return pose ? toPhone(drawFigure(ex, pose)) : null
}

const FRAMES = 12
/** The movement, a few moments of it for the app to fill in between; or the muscles it works, where we haven't drawn it. */
export function phoneMotion(ex: Exercise): { frames: PhoneFigure[]; secs: number; loops: boolean } {
  const motion = motionFor(ex)
  if (!motion) return { frames: [toPhone(drawMuscles(ex.muscle, ex.secondary))], secs: 0, loops: false }
  const box = motionBox(ex, motion)
  return { frames: Array.from({ length: FRAMES + 1 }, (_, i) => toPhone(drawMotion(ex, motion, i / FRAMES, box))), ...motionTiming(motion) }
}
