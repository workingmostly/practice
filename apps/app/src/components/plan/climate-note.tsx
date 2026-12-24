import { ArrowUpRight } from "lucide-react"

/**
 * What Practice gives to Stripe Climate from each payment to us. Stripe's own checkout shows this by itself, but ours
 * is built into the app, so it's here. Keep the percentage the same as in Stripe → Climate.
 */
const PAGE = "https://climate.stripe.com/hC1iG5"
const CO2 = <>CO<sub className="bottom-[-.2em] text-[.75em]">2</sub></>

/** While they're paying: no link, so nothing leads away from the card form. */
export function ClimateNote() {
  return (
    <div className="flex items-center justify-center gap-2.5 border-t border-hairline pt-4 text-xs text-muted-foreground">
      <img src="/icons/climate.svg" alt="" className="size-5 shrink-0" />
      <p><strong className="font-medium text-foreground">1% of your purchase</strong> goes to removing {CO2} from the atmosphere.</p>
    </div>
  )
}

/** On Settings → Subscription, with what Pro includes. */
export function ClimateLink() {
  return (
    <a href={PAGE} target="_blank" rel="noreferrer" className="flex w-fit items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
      <img src="/icons/climate.svg" alt="" className="size-5 shrink-0" />
      <span>1% of what you pay goes to removing {CO2} from the atmosphere</span>
      <ArrowUpRight aria-hidden className="size-3.5 shrink-0" />
    </a>
  )
}
