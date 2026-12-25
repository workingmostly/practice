import { memo } from "react"
import { capsulePath, drawFigure, type Figure, type PoseName } from "@/lib/exercises/figure"
import type { Exercise } from "@/lib/exercises/types"
import { cn } from "@/lib/utils"

/** An illustration of the exercise: a posed figure, the muscles it works in colour. */
export const ExerciseFigure = memo(function ExerciseFigure({
  exercise, pose, className,
}: {
  exercise: Pick<Exercise, "name" | "muscle" | "category" | "equipment">
  pose?: PoseName
  className?: string
}) {
  return <FigureSvg fig={drawFigure(exercise, pose)} className={cn("rounded-xl", className)} />
})

export function FigureSvg({ fig, className }: { fig: Figure; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={cn("shrink-0", className)} style={{ background: fig.bg }}>
      {fig.shapes.map((s, i) => {
        const line = "outline" in s && s.outline ? { stroke: fig.bg, strokeWidth: fig.outline, paintOrder: "stroke" as const } : {}
        if (s.t === "cap") return <path key={i} d={capsulePath(s.a, s.b, s.ra, s.rb)} fill={s.fill} {...line} />
        if (s.t === "circle") return <circle key={i} cx={s.c[0]} cy={s.c[1]} r={s.r} fill={s.fill} stroke={s.stroke} strokeWidth={s.sw} {...line} />
        if (s.t === "ellipse") return <ellipse key={i} cx={s.c[0]} cy={s.c[1]} rx={s.rx} ry={s.ry} fill={s.fill} />
        if (s.t === "line") return <line key={i} x1={s.a[0]} y1={s.a[1]} x2={s.b[0]} y2={s.b[1]} stroke={s.stroke} strokeWidth={s.w} strokeLinecap="round" />
        return <rect key={i} x={s.c[0] - s.w / 2} y={s.c[1] - s.h / 2} width={s.w} height={s.h} rx={s.r} fill={s.fill} transform={s.angle ? `rotate(${s.angle} ${s.c[0]} ${s.c[1]})` : undefined} />
      })}
    </svg>
  )
}
