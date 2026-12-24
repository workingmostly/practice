/** A signature someone has drawn, kept as the lines they made: an SVG path of whole numbers inside this box. */
export const SIGNATURE_BOX = { width: 600, height: 200 }
/** Plenty for a name. After this the pen stops, so a scribble can't grow without end. */
export const MAX_POINTS = 1200
export const MAX_SIGNATURE = 30_000

export type Point = [x: number, y: number]

/** Smooths each stroke by curving through the middle of every pair of points. */
export function strokesToPath(strokes: Point[][]) {
  return strokes.map((s) => {
    const [first, ...rest] = s
    if (!first) return ""
    if (rest.length < 2) return `M${first.join(" ")}L${(rest[0] ?? first).join(" ")}`
    const curves = rest.slice(0, -1).map((p, i) => `Q${p.join(" ")} ${mid(p, rest[i + 1]).join(" ")}`)
    return `M${first.join(" ")}${curves.join("")}L${rest[rest.length - 1].join(" ")}`
  }).join("")
}

const mid = (a: Point, b: Point): Point => [Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2)]

/** Only what strokesToPath makes. The database checks the same. */
export const isSignature = (path: string) => path.length <= MAX_SIGNATURE && /^M[MLQ0-9 ]+$/.test(path)
