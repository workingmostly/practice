import Link from "next/link"
import { COACHING, type Area, type Offers } from "@/lib/offers"

/** At the end of a builder, when there's more of its kind of coaching than the practice has ticked. */
export function MoreToCoach({ offers, area }: { offers: Offers; area: Area }) {
  const off = COACHING.find((g) => g.area === area)!.items.filter((i) => !offers.includes(i.value)).map((i) => i.label.toLowerCase())
  if (!off.length) return null
  return (
    <p className="mt-8 text-sm text-muted-foreground">
      Also coach {new Intl.ListFormat("en-GB", { type: "disjunction" }).format(off)}? <Link href="/settings#coaching" className="underline underline-offset-2 hover:text-foreground">Add it in Settings</Link>
    </p>
  )
}
