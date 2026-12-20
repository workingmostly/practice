"use client"

import { createElement, useId } from "react"
import type { NavKey } from "@/lib/nav"
import { cn } from "@/lib/utils"

/**
 * Filled versions of the nav's Lucide icons, for the page you're on. Lucide has no filled set, and
 * filling its outlines turns most of them into blobs, so each is drawn from the outline icon's own
 * shapes: its body filled, with its details (a calendar's dots, a card's stripe, a clipboard's tick)
 * cut out through a mask. The outline matches the unfilled icon exactly, so nothing shifts.
 *
 * Each icon: `fill` shapes are filled and outlined, `cut` shapes are knocked out of everything (a
 * `fill` on a cut removes its inside too), and `line` shapes are drawn as plain strokes.
 */
type Shape = [tag: "path" | "rect" | "circle" | "line" | "polyline", attrs: Record<string, string>]
type Spec = { fill: Shape[]; cut?: Shape[]; line?: Shape[] }

const p = (d: string): Shape => ["path", { d }]

const ICONS: Partial<Record<NavKey, Spec>> = {
  home: {
    fill: [p("M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z")],
    cut: [["path", { d: "M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8", fill: "black" }]],
  },
  inbox: {
    fill: [p("M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11")],
    cut: [["polyline", { points: "22 12 16 12 14 15 10 15 8 12 2 12" }]],
  },
  calendar: {
    fill: [["rect", { x: "3", y: "3", width: "18", height: "18", rx: "2" }]],
    line: [p("M8 2v3"), p("M16 2v3")],
    cut: [p("M3 9h18"), p("M8 13h.01"), p("M12 13h.01"), p("M16 13h.01"), p("M8 17h.01"), p("M12 17h.01"), p("M16 17h.01")],
  },
  clients: {
    fill: [p("M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2z"), ["circle", { cx: "9", cy: "7", r: "4" }]],
    line: [p("M16 3.128a4 4 0 0 1 0 7.744"), p("M22 21v-2a4 4 0 0 0-3-3.87")],
  },
  "check-ins": {
    fill: [p("M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"), ["rect", { width: "8", height: "4", x: "8", y: "2", rx: "1", ry: "1" }]],
    cut: [p("m9 14 2 2 4-4")],
  },
  training: {
    fill: [
      p("M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z"),
      p("M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z"),
    ],
    line: [p("m2.5 21.5 1.4-1.4"), p("m20.1 3.9 1.4-1.4"), p("m9.6 14.4 4.8-4.8")],
  },
  nutrition: {
    fill: [p("M4 12a1 1 0 0 0-.99 1.133A9 9 0 0 0 12 21a9 9 0 0 0 8.99-7.867A1 1 0 0 0 20 12z")],
    line: [
      p("M19.496 12a2.5 2.5 0 0 0 .399-2.214A2 2 0 0 0 20.32 6.5 2 2 0 0 0 19 3a2 2 0 0 0-1.5.68 2 2 0 0 0-3.287.424 2.5 2.5 0 0 0-3.189 2.06A3 3 0 0 0 12 12l4-4"),
      p("M7 21h10"), p("M9.85 6.907A3.5 3.5 0 0 0 5.05 12"),
    ],
  },
  content: {
    fill: [["rect", { width: "8", height: "18", x: "3", y: "3", rx: "1" }], p("M20.4 18.9c.2.5-.1 1.1-.6 1.3l-1.9.7c-.5.2-1.1-.1-1.3-.6L11.1 5.1c-.2-.5.1-1.1.6-1.3l1.9-.7c.5-.2 1.1.1 1.3.6Z")],
    cut: [p("M7 3v18")],
  },
  billing: {
    fill: [["rect", { width: "20", height: "14", x: "2", y: "5", rx: "2" }]],
    cut: [p("M2 10h20"), p("M6 14h2")],
  },
  profile: {
    fill: [["rect", { x: "2", y: "5", width: "20", height: "14", rx: "2" }]],
    cut: [p("M13 19a4 4 0 0 0-8 0"), p("M16 10h2"), p("M16 14h2"), ["circle", { cx: "9", cy: "12", r: "3", fill: "black" }]],
  },
}

export const hasFilledIcon = (key: NavKey) => key in ICONS

export function FilledNavIcon({ navKey, className }: { navKey: NavKey; className?: string }) {
  const id = useId()
  const spec = ICONS[navKey]
  if (!spec) return null
  const draw = (shapes: Shape[] | undefined, extra: Record<string, string>) =>
    shapes?.map(([tag, attrs], i) => createElement(tag, { key: i, ...extra, ...attrs }))
  return (
    <svg
      viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
      className={cn("lucide", className)} aria-hidden
    >
      {spec.cut ? (
        <mask id={id} maskUnits="userSpaceOnUse" x="-2" y="-2" width="28" height="28">
          <rect x="-2" y="-2" width="28" height="28" fill="white" stroke="none" />
          {draw(spec.cut, { stroke: "black" })}
        </mask>
      ) : null}
      <g mask={spec.cut ? `url(#${id})` : undefined}>
        {draw(spec.fill, { fill: "currentColor" })}
        {draw(spec.line, {})}
      </g>
    </svg>
  )
}
