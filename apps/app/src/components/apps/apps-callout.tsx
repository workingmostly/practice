import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { NUTRITION_APPS, TRAINING_APPS } from "@/lib/clients"
import { getScope } from "@/lib/dal"
import { cn } from "@/lib/utils"

type Kind = "training" | "nutrition"

const COPY = {
  training: {
    title: "Which apps do your clients train in?",
    body: "Choose the apps your practice works with, so programs reach clients where they already log, and you know how to keep up with each.",
    icons: ["/icons/strong.png", "/icons/hevy.png", "/icons/garmin.png", "/icons/practice-dark.svg"],
    tint: "border-[#E9E2D6] from-[#FBF6EE] via-[#FDFBF7] to-[#F3F1FB] dark:border-border dark:from-muted/70 dark:via-background dark:to-muted/40",
    grid: "bg-[linear-gradient(#a16207_1px,transparent_1px),linear-gradient(90deg,#a16207_1px,transparent_1px)]",
  },
  nutrition: {
    title: "Which apps do your clients log food in?",
    body: "Choose the apps your practice works with, so clients know where to put their targets, and you know how to keep up with each.",
    icons: ["/icons/myfitnesspal.png", "/icons/macrofactor.png", "/icons/usemacro.png", "/icons/practice-dark.svg"],
    tint: "border-[#DCEBDF] from-[#EFF7F0] via-[#F8FBF8] to-[#EEF4FB] dark:border-border dark:from-muted/70 dark:via-background dark:to-muted/40",
    grid: "bg-[linear-gradient(#15803d_1px,transparent_1px),linear-gradient(90deg,#15803d_1px,transparent_1px)]",
  },
} as const

/** Shown at the top of Training or Nutrition until the practice has chosen an app of that kind. */
export async function AppsCallout({ kind }: { kind: Kind }) {
  const { workspace } = await getScope()
  const values = new Set<string>((kind === "training" ? TRAINING_APPS : NUTRITION_APPS).map((a) => a.value))
  if ((workspace.apps ?? []).some((a) => values.has(a))) return null
  return <AppsCalloutCard kind={kind} />
}

export function AppsCalloutCard({ kind }: { kind: Kind }) {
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
              className={cn("-ml-3 size-12 rounded-xl bg-white shadow-sm ring-2 ring-white dark:ring-background first:ml-0", ["-rotate-6", "rotate-2 -translate-y-1", "-rotate-2", "rotate-6 translate-y-0.5"][i])}
            />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold">{c.title}</h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">{c.body}</p>
        </div>
        <Button asChild className="shrink-0 self-start md:self-center">
          <Link href={`/apps?tab=${kind}`}>Choose your apps <ArrowRight /></Link>
        </Button>
      </div>
    </div>
  )
}
