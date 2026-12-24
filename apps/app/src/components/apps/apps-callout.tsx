"use client"

import Link from "next/link"
import { ArrowRight, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useHidden } from "@/lib/use-hidden"
import { cn } from "@/lib/utils"

type Kind = "training" | "nutrition"

const COPY = {
  training: {
    title: "Send plans to your clients’ training apps",
    body: "Soon you’ll be able to send programs straight to Hevy and Garmin. Until then, clients can follow them in Practice or Strong.",
    icons: ["/icons/hevy.png", "/icons/garmin.png", "/icons/practice-dark.svg"],
    tint: "border-[#E9E2D6] from-[#FBF6EE] via-[#FDFBF7] to-[#F3F1FB] dark:border-border dark:from-muted/70 dark:via-background dark:to-muted/40",
    grid: "bg-[linear-gradient(#a16207_1px,transparent_1px),linear-gradient(90deg,#a16207_1px,transparent_1px)]",
  },
  nutrition: {
    title: "Send targets to your clients’ food apps",
    body: "Soon you’ll be able to send targets to the apps clients already use. Until then, they can log their food in Practice.",
    icons: ["/icons/myfitnesspal.png", "/icons/macrofactor.png", "/icons/cronometer.png", "/icons/usemacro.png", "/icons/practice-dark.svg"],
    tint: "border-[#DCEBDF] from-[#EFF7F0] via-[#F8FBF8] to-[#EEF4FB] dark:border-border dark:from-muted/70 dark:via-background dark:to-muted/40",
    grid: "bg-[linear-gradient(#15803d_1px,transparent_1px),linear-gradient(90deg,#15803d_1px,transparent_1px)]",
  },
} as const

/** At the top of Training and Nutrition: the apps plans will reach. They can hide it. */
export function AppsCallout({ kind }: { kind: Kind }) {
  const { shown, hide } = useHidden(`practice:apps-callout-hidden:${kind}`)
  if (!shown) return null
  const c = COPY[kind]
  return (
    <div className={cn("relative overflow-hidden rounded-2xl border bg-gradient-to-br p-5 sm:p-6", c.tint)}>
      <div aria-hidden className={cn("pointer-events-none absolute inset-0 bg-[size:28px_28px] opacity-[0.05] [mask-image:linear-gradient(90deg,transparent,black_70%)]", c.grid)} />
      <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:gap-8">
        {/* The apps (Practice's own player among them), fanned like a hand of cards */}
        <div aria-hidden className="flex shrink-0 items-center pl-1">
          {c.icons.map((src, i) => (
            <img
              key={src}
              src={src}
              alt=""
              className={cn("-ml-3 size-12 rounded-xl bg-white shadow-sm ring-2 ring-white dark:ring-background first:ml-0", ["-rotate-6", "rotate-2 -translate-y-1", "-rotate-2", "rotate-6 translate-y-0.5", "-rotate-3 -translate-y-0.5"][i])}
            />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-semibold">
            {c.title}
            <span className="rounded-full bg-foreground/[.07] px-2 py-0.5 text-xs font-medium text-muted-foreground">Coming soon</span>
          </h2>
          <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">{c.body}</p>
        </div>
        <Button asChild variant="outline" className="shrink-0 self-start md:mr-6 md:self-center">
          <Link href={`/apps?tab=${kind}`}>See all apps <ArrowRight /></Link>
        </Button>
      </div>
      <button type="button" onClick={hide} aria-label="Hide this" className="absolute top-2 right-2 grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-foreground/5 hover:text-foreground">
        <X className="size-4" />
      </button>
    </div>
  )
}
