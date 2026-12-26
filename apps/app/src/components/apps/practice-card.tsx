import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { PRACTICE, PracticePhone, type Screen } from "@/components/apps/phones"
import { coachesFood, type Area, type Offers } from "@/lib/offers"
import { DOTTED_PAPER } from "@/lib/paper"
import { cn } from "@/lib/utils"

type Card = { title: string; body: string; link: string; href: string; front: Screen; back: Screen }

/** What clients get, in the parts of it this practice uses. */
function cardFor(area: Area, o: Offers): Card {
  if (area === "nutrition") {
    const card = { link: "Links are on each nutrition plan", href: "/nutrition", front: "diary", back: "meals" } as const
    if (!coachesFood(o)) return { ...card, front: "supplements", back: "supplements", title: "Practice supplement list", body: "Every client gets a link with what to take, how much and when. No app to download, and they can tell you how they’re getting on." }
    return { ...card, title: "Practice food diary", body: "Every client on a nutrition plan gets a link with the targets you set, where they log what they eat. No app to download, and you see each day on their profile." }
  }
  const lifts = o.includes("strength"), runs = o.includes("conditioning")
  const how = lifts && runs ? "set by set in the gym or step by step on a run" : runs ? "a step at a time" : "set by set"
  return {
    title: "Practice workout player", link: "Plan links are on each training plan", href: "/training",
    body: `Every client gets a link that plays their training plan, ${how}. No app to download, and what they log comes straight back to you.`,
    front: lifts || !runs ? "workout" : "session", back: runs ? "session" : "workout",
  }
}

/** Practice's own player or food diary, on the Apps page: always on, so it's set apart from the apps a practice can choose. */
export function PracticeCard({ area, offers }: { area: Area; offers: Offers }) {
  const c = cardFor(area, offers)
  return (
    <li className={cn("@container overflow-hidden rounded-2xl border border-hairline md:col-span-2", DOTTED_PAPER)}>
      <div className="flex flex-col @min-[36rem]:flex-row @min-[36rem]:items-stretch">
        <div className="min-w-0 flex-1 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <img src={PRACTICE.icon} alt="" className="size-9 rounded-lg" />
            <div className="min-w-0">
              <p className="font-medium">{c.title}</p>
              <p className="text-xs text-muted-foreground">Always on, for every client</p>
            </div>
          </div>
          <p className="mt-3 max-w-lg text-sm">{c.body}</p>
          <Link href={c.href} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
            {c.link} <ArrowRight className="size-3.5" />
          </Link>
        </div>
        <div aria-hidden className="relative mx-auto h-[190px] w-[264px] shrink-0 select-none @min-[36rem]:mx-0 @min-[36rem]:mr-8 @min-[36rem]:h-auto">
          {c.back === c.front ? null : <PracticePhone screen={c.back} className="absolute top-10 right-0 @min-[36rem]:top-12" />}
          <PracticePhone screen={c.front} className={cn("absolute top-3 @min-[36rem]:top-6", c.back === c.front ? "left-[71px]" : "left-0")} />
        </div>
      </div>
    </li>
  )
}
