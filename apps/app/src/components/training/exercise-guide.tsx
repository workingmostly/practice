"use client"

import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { Lightbulb, Pause, Play } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { drawMotion, drawMuscles, motionBox, motionFor, motionTiming, type MotionName } from "@/lib/exercises/motion"
import { MUSCLES, type Exercise, type ExerciseGuide } from "@/lib/exercises/types"
import { Skeleton } from "@/components/ui/skeleton"
import { FigureSvg } from "./exercise-figure"
import { MuscleChip } from "./exercise-bits"

/** Whether there's anything to show for an exercise: a coach's own may have neither steps nor a movement we know. */
export const hasGuide = (ex: Exercise, guide: ExerciseGuide | null) => Boolean(guide) || motionFor(ex) !== null

/**
 * How to do an exercise: the movement playing (or, where we haven't drawn it, the muscles it works), then the
 * steps and one thing to watch. `guide` is undefined while it's on its way.
 */
export function ExerciseGuideDialog({ open, onOpenChange, exercise, guide }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  exercise: Exercise
  guide: ExerciseGuide | null | undefined
}) {
  const motion = motionFor(exercise)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto p-0 sm:max-w-md [&>[data-slot=dialog-close]]:text-neutral-800 [&>[data-slot=dialog-close]]:hover:bg-black/5">
        {motion ? <MotionPicture exercise={exercise} motion={motion} /> : <MusclePicture exercise={exercise} />}
        <div className="p-5">
          <DialogHeader>
            <DialogTitle className="pr-6 text-lg leading-tight">{exercise.name}</DialogTitle>
            <DialogDescription className="sr-only">How to do it</DialogDescription>
          </DialogHeader>
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <MuscleChip muscle={exercise.muscle} />
            {exercise.secondary.length ? <span>also {exercise.secondary.slice(0, 3).map((m) => MUSCLES[m].toLowerCase()).join(", ")}</span> : null}
          </p>
          {guide === undefined ? (
            <div className="mt-5 grid gap-3"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-2/3" /></div>
          ) : guide ? (
            <>
              <ol className="mt-5 grid gap-3.5">
                {guide.steps.map((s, i) => (
                  <li key={i} className="flex gap-3 text-[15px] leading-relaxed">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-semibold tabular-nums">{i + 1}</span>
                    <span className="min-w-0">{s}</span>
                  </li>
                ))}
              </ol>
              {guide.tip ? (
                <p className="mt-5 flex gap-2.5 rounded-xl bg-muted/60 p-3 text-sm leading-relaxed">
                  <Lightbulb className="mt-0.5 size-4 shrink-0 text-muted-foreground" /> <span className="min-w-0">{guide.tip}</span>
                </p>
              ) : null}
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}

const STILL = "(prefers-reduced-motion: reduce)"
const usePrefersStill = () => useSyncExternalStore(
  (cb) => { const m = matchMedia(STILL); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb) },
  () => matchMedia(STILL).matches,
  () => false,
)

/** Where in the movement to be, `t` seconds in: a short pause at each end, and easing between. */
function progress(t: number, secs: number, loops: boolean) {
  if (loops) return (t / secs) % 1
  const x = (t / secs) % 1
  const ease = (v: number) => (v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2)
  if (x < 0.08) return 0
  if (x < 0.46) return ease((x - 0.08) / 0.38)
  if (x < 0.54) return 1
  return 1 - ease((x - 0.54) / 0.46)
}

function MotionPicture({ exercise, motion }: { exercise: Exercise; motion: MotionName }) {
  const box = useMemo(() => motionBox(exercise, motion), [exercise, motion])
  const { secs, loops } = motionTiming(motion)
  const still = usePrefersStill()
  const [choice, setChoice] = useState<boolean | null>(null)
  const playing = choice ?? !still
  const [t, setT] = useState(0)
  useEffect(() => {
    if (!playing) return
    let last: number | null = null
    let id = requestAnimationFrame(function tick(now) {
      if (last !== null) { const by = Math.min(now - last, 100) / 1000; setT((x) => x + by) }
      last = now
      id = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(id)
  }, [playing])

  // Start and finish side by side for anyone who'd rather things didn't move.
  if (!playing && choice === null) {
    const [a, b] = [drawMotion(exercise, motion, 0, box), drawMotion(exercise, motion, loops ? 0.5 : 1, box)]
    return (
      <div className="relative flex justify-center" style={{ background: a.bg }}>
        <FigureSvg fig={a} className="h-auto w-1/2" /><FigureSvg fig={b} className="h-auto w-1/2" />
        <PlayButton playing={false} onClick={() => setChoice(true)} />
      </div>
    )
  }
  const fig = drawMotion(exercise, motion, progress(t, secs, loops), box)
  return (
    <div className="relative flex justify-center" style={{ background: fig.bg }} role="img" aria-label={`${exercise.name}, shown moving`}>
      <FigureSvg fig={fig} className="size-72 max-w-full" />
      <PlayButton playing={playing} onClick={() => setChoice(!playing)} />
    </div>
  )
}

function PlayButton({ playing, onClick }: { playing: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={playing ? "Pause" : "Play"} className="absolute right-3 bottom-3 grid size-9 place-items-center rounded-full bg-white/80 text-neutral-800 hover:bg-white">
      {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 translate-x-px fill-current" />}
    </button>
  )
}

function MusclePicture({ exercise }: { exercise: Exercise }) {
  const fig = useMemo(() => drawMuscles(exercise.muscle, exercise.secondary), [exercise])
  return (
    <div className="flex justify-center" style={{ background: fig.bg }} role="img" aria-label={`Works the ${MUSCLES[exercise.muscle].toLowerCase()}`}>
      <FigureSvg fig={fig} className="size-60 max-w-full" />
    </div>
  )
}
