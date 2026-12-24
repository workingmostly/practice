"use client"

import { useRef, useState } from "react"
import { MAX_POINTS, SIGNATURE_BOX, strokesToPath, type Point } from "@/lib/signature"
import { cn } from "@/lib/utils"

const { width: W, height: H } = SIGNATURE_BOX
const VIEW = `0 0 ${W} ${H}`

const Ink = ({ path }: { path: string }) => <path d={path} fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />

/** A signature, as it was drawn. */
export function Signature({ path, name, className }: { path: string; name: string; className?: string }) {
  return <svg viewBox={VIEW} role="img" aria-label={`${name}’s signature`} className={cn("w-full max-w-60", className)}><Ink path={path} /></svg>
}

/** Somewhere to sign with a finger, pen or mouse. */
export function SignaturePad({ id, missing, onChange }: { id: string; /** They tried to sign without it. */ missing: boolean; onChange: (path: string | null) => void }) {
  const strokes = useRef<Point[][]>([])
  const pen = useRef<number | null>(null)
  const [path, setPath] = useState("")

  const add = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const stroke = strokes.current[strokes.current.length - 1]
    const native = e.nativeEvent
    // Everywhere the pen has been since the last frame, so quick strokes stay round.
    const moves = native.getCoalescedEvents?.() ?? []
    for (const m of moves.length ? moves : [native]) {
      if (strokes.current.reduce((n, s) => n + s.length, 0) >= MAX_POINTS) break
      const at = (v: number, size: number, max: number) => Math.round(Math.min(1, Math.max(0, v / size)) * max)
      const p: Point = [at(m.clientX - box.left, box.width, W), at(m.clientY - box.top, box.height, H)]
      const last = stroke[stroke.length - 1]
      if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) >= 4) stroke.push(p)
    }
    setPath(strokesToPath(strokes.current))
  }
  const lift = (e: React.PointerEvent) => {
    if (pen.current !== e.pointerId) return
    pen.current = null
    onChange(strokesToPath(strokes.current) || null)
  }
  const clear = () => {
    strokes.current = []
    setPath("")
    onChange(null)
  }

  return (
    <div className="mt-5">
      <div className="flex h-6 items-center justify-between text-sm">
        <span id={id} className="font-semibold">Draw your signature</span>
        {path ? <button type="button" className="text-muted-foreground underline underline-offset-2 hover:text-foreground" onClick={clear}>Clear</button> : null}
      </div>
      <svg
        viewBox={VIEW} role="img" aria-labelledby={id}
        className={cn("mt-2 aspect-3/1 w-full cursor-crosshair touch-none rounded-lg border select-none dark:bg-input/30", missing ? "border-destructive" : "border-input")}
        onPointerDown={(e) => {
          if (pen.current !== null || e.button !== 0) return
          pen.current = e.pointerId
          e.currentTarget.setPointerCapture(e.pointerId)
          strokes.current.push([])
          add(e)
        }}
        onPointerMove={(e) => { if (pen.current === e.pointerId) add(e) }}
        onPointerUp={lift}
        onPointerCancel={lift}
      >
        <path d={`M40 ${H - 45}H${W - 40}`} className="stroke-border" strokeWidth={2} />
        <Ink path={path} />
      </svg>
    </div>
  )
}
