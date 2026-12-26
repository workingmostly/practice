import { Check, Coffee, Minus, Plus, Salad, Search, Soup } from "lucide-react"
import { SupplementIcon } from "@/components/supplements/supplement-icon"
import { DOTTED_PAPER } from "@/lib/paper"
import { cn } from "@/lib/utils"

/** Small drawings of what each part of a nutrition plan gives a client, so a coach can see what they'd be adding. */
const Paper = ({ className, children }: { className?: string; children: React.ReactNode }) => <div aria-hidden className={cn("pointer-events-none grid h-24 place-items-center overflow-hidden px-3 select-none", DOTTED_PAPER, className)}>{children}</div>
const Slip = ({ className, children }: { className?: string; children: React.ReactNode }) => <span className={cn("flex items-center gap-1.5 rounded-md border border-hairline bg-background px-2 py-1 text-[11px] leading-tight font-medium whitespace-nowrap", className)}>{children}</span>

export const MealsArt = () => (
  <Paper><span className="grid gap-1">{([[Coffee, "Porridge"], [Salad, "Lentil salad"], [Soup, "Baked salmon"]] as const).map(([Icon, t]) => <Slip key={t} className="w-28"><Icon className="size-3 text-muted-foreground" />{t}</Slip>)}</span></Paper>
)
export const FoodsArt = () => (
  <Paper><span className="grid justify-items-center gap-1.5"><Slip><Plus className="size-3 text-emerald-600 dark:text-emerald-400" />Beans</Slip><span className="flex gap-1.5"><Slip><Plus className="size-3 text-emerald-600 dark:text-emerald-400" />Oats</Slip><Slip><Minus className="size-3 text-muted-foreground" />Butter</Slip></span></span></Paper>
)
/** Practice's own guides, as they look in Content. */
export const GuidesArt = () => (
  <Paper>
    <span className="flex items-center">
      {["mediterranean-eating", "fibre-and-water", "more-iron"].map((s, i) => <img key={s} src={`/guides/${s}.svg`} alt="" className={cn("h-9 w-13 rounded-md object-cover ring-2 ring-background", i === 1 && "z-[1] h-12 w-17", i === 0 && "-mr-3", i === 2 && "-ml-3")} />)}
    </span>
  </Paper>
)
export const LinkArt = () => (
  <Paper><span className="flex gap-2">{["googledocs.svg", "notion.png"].map((s) => <span key={s} className="grid size-10 place-items-center rounded-xl border border-hairline bg-white"><img src={`/icons/${s}`} alt="" className="size-6 object-contain" /></span>)}</span></Paper>
)

export const SimpleArt = () => (
  <Paper className="h-20"><Slip className="w-44 justify-between py-1.5"><span>Chicken wrap</span><span className="font-normal text-muted-foreground">450 kcal</span></Slip></Paper>
)
export const SearchArt = () => (
  <Paper className="h-20">
    <span className="grid w-44 gap-1">
      <Slip className="py-1.5"><Search className="size-3 text-muted-foreground" />Salmon</Slip>
      <Slip className="justify-between"><span>Salmon, baked</span><Check className="size-3" /></Slip>
    </span>
  </Paper>
)
/** What to take, with nothing to fill in. */
export const NoDiaryArt = () => (
  <Paper className="h-20"><Slip className="w-44 py-1"><SupplementIcon id="vitamin-d" className="size-6" />Vitamin D<span className="ml-auto font-normal text-muted-foreground">Daily</span></Slip></Paper>
)
