import { EyeOff, Lock } from "lucide-react"
import { PracticeLogo } from "@practice/brand/logo"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { FREE_CLIENTS, planCost, pounds, SEAT_PENCE } from "@/lib/plan"
import { ClimateLink } from "./climate-note"
import { ProBadge } from "./pro-badge"

/** The example price: a few clients more than they get free. */
const MORE = 3

/**
 * What Pro costs and adds, on Settings → Subscription while they're on the free plan. Laid out like the website: white
 * cards on dotted paper, each with a small piece of Practice itself.
 */
export function ProCard({ free, action }: { free: number; action: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-hairline bg-sidebar bg-[radial-gradient(circle_at_1px_1px,color-mix(in_srgb,var(--foreground)_8%,transparent)_1px,transparent_0)] bg-[length:14px_14px] p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <ProBadge />
          <h2 className="mt-3 text-xl font-semibold tracking-tight">Your first extra seat turns on Pro</h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">{free} seats are always free. Each one after that is {pounds(SEAT_PENCE)} a month, so {free + MORE} clients cost {pounds(planCost(free + MORE, 0, free))} a month.</p>
        </div>
        {action}
      </div>
      <ul className="mt-5 grid gap-3 sm:grid-cols-3">
        <Extra text={`${pounds(SEAT_PENCE)} a month for each extra client`}><Clients /></Extra>
        <Extra text="Ask Claude or ChatGPT about your practice"><Question /></Extra>
        <Extra text="Hide “Powered by Practice”, and use your own domain"><Profile /></Extra>
      </ul>
      <div className="mt-4"><ClimateLink /></div>
    </section>
  )
}

function Extra({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <li className="overflow-hidden rounded-xl bg-card shadow-(--card-shadow) ring-1 ring-foreground/5">
      <div aria-hidden className="h-32 overflow-hidden px-3.5 pt-3.5 text-[11px] leading-tight select-none">{children}</div>
      <p className="p-3.5 text-sm leading-snug font-medium">{text}</p>
    </li>
  )
}

/** What each client costs: the free seats, then the paid ones, carrying on past the edge. */
function Clients() {
  return (
    <div className="grid h-full content-start gap-1.5 mask-[linear-gradient(#000_78%,transparent)]">
      {["Ella Brooks", "Dan Walsh", "Becky Holmes", "Tom Reid"].map((name, i) => (
        <span key={name} className="flex items-center gap-2 font-medium"><ClientAvatar name={name} className="size-6 text-[9px]" /><span className="flex-1">{name}</span>{i < FREE_CLIENTS ? <span className="font-normal text-muted-foreground">Free</span> : <span>{pounds(SEAT_PENCE)}</span>}</span>
      ))}
    </div>
  )
}

function Question() {
  return (
    <div className="grid h-full content-start gap-1.5">
      <span className="flex -space-x-1">
        <img src="/icons/claude.png" alt="" className="size-6 rounded-[7px] ring-2 ring-card" />
        <img src="/icons/chatgpt.png" alt="" className="size-6 rounded-[7px] ring-2 ring-card" />
      </span>
      <span className="justify-self-end rounded-[10px] rounded-br-[3px] bg-secondary px-2 py-1.5">Who missed a check-in?</span>
      <span className="justify-self-start rounded-[10px] rounded-bl-[3px] border border-hairline px-2 py-1.5">Just Dan, on Tuesday.</span>
    </div>
  )
}

/** A public profile at the coach's own address, with the label on its way out. */
function Profile() {
  return (
    <div className="grid h-full content-start justify-items-center gap-2 rounded-t-xl border border-b-0 border-hairline mask-[linear-gradient(#000_80%,transparent)]">
      <span className="flex w-full items-center justify-center gap-1 border-b border-hairline py-1.5 text-[10px]"><Lock className="size-2.5 text-subtle" />jesscarter.com</span>
      <span className="flex items-center gap-1.5 self-center font-medium"><ClientAvatar coach name="Jess Carter" className="size-5 text-[8px]" />Jess Carter</span>
      <span className="w-[calc(100%-1.5rem)] rounded-md bg-primary py-1 text-center text-[10px] font-medium text-primary-foreground">Work with me</span>
      <span className="flex items-center gap-1 rounded-full border border-dashed border-border px-2 py-0.5 text-[10px] whitespace-nowrap text-subtle">
        <EyeOff className="size-3" />Powered by <PracticeLogo className="h-[.7em] w-auto" />Practice
      </span>
    </div>
  )
}
