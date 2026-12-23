import Link from "next/link"
import { ArrowRight } from "lucide-react"

/** Practice's own food diary, on the Apps page: always on, like the workout player. */
export function DiaryCard() {
  return (
    <li className="relative overflow-hidden rounded-xl border border-hairline bg-gradient-to-br from-[#EFF7F0] via-background to-[#EEF4FB] dark:from-muted/70 dark:to-muted/40 md:col-span-2">
      <div className="flex items-end gap-5 px-4 pt-4">
        <div className="min-w-0 flex-1 pb-4">
          <div className="flex items-center gap-3">
            <img src="/icons/practice-dark.svg" alt="" className="size-9 rounded-lg" />
            <div className="min-w-0">
              <p className="font-medium">Practice food diary</p>
              <p className="text-xs text-muted-foreground">Always on, for every client</p>
            </div>
          </div>
          <p className="mt-3 max-w-lg text-sm">
            Every client on a nutrition plan gets a link with the targets you set, where they log what they eat. No app to
            download, and you see each day on their profile.
          </p>
          <Link href="/nutrition" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
            Links are on each nutrition plan <ArrowRight className="size-3.5" />
          </Link>
        </div>
        <DiaryPhone />
      </div>
    </li>
  )
}

/** The diary, drawn small, running off the bottom of the card like the workout player's phone. */
function DiaryPhone() {
  return (
    <div aria-hidden className="relative hidden h-[150px] w-[142px] shrink-0 overflow-hidden sm:block">
      <div className="absolute inset-x-0 top-0 -bottom-6 rounded-t-[24px] bg-gradient-to-b from-[#E6E3DE] to-[#C9C4BC] p-px shadow-[0_14px_28px_-14px_rgba(0,0,0,.35)]">
        <div className="h-full rounded-t-[23px] bg-black p-[3px] pb-0">
          <div className="relative h-full rounded-t-[20px] bg-[#FBFAF8] px-2.5 text-[#1a1918]">
            <span className="absolute top-1 left-1/2 h-2 w-8 -translate-x-1/2 rounded-full bg-black" />
            <p className="pt-[18px] text-[9px] font-semibold">Today</p>
            <div className="mt-1 rounded-md border border-black/8 p-1.5">
              <p className="text-[11px] leading-none font-semibold">1,240 <span className="text-[6px] font-normal text-black/50">of 2,000 kcal</span></p>
              <span className="mt-1 block h-1 overflow-hidden rounded-full bg-black/8"><span className="block h-full w-[62%] rounded-full bg-[#151413]" /></span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-[5.5px] text-black/55">
                {[["Protein", "w-[70%]"], ["Carbs", "w-[55%]"], ["Fat", "w-[60%]"]].map(([l, w]) => <span key={l}>{l}<span className="mt-0.5 block h-[3px] overflow-hidden rounded-full bg-black/8"><span className={`block h-full rounded-full bg-[#151413] ${w}`} /></span></span>)}
              </div>
            </div>
            <ul className="mt-1.5 text-[6.5px]">
              {[["Porridge and berries", "380"], ["Chicken and rice", "560"], ["Greek yoghurt", "300"]].map(([f, k]) => <li key={f} className="flex justify-between border-b border-black/6 py-[4px]"><span>{f}</span><span className="text-black/50">{k}</span></li>)}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
