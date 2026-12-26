import { ArrowUpRight } from "lucide-react"
import { doseLine, inLibrary, labelIn, readMore, WHEN, type SupplementItem } from "@/lib/supplements"
import { cn } from "@/lib/utils"
import { SupplementIcon } from "./supplement-icon"

/** Supplements to read, not change: what it is, how much, how often and when. The name opens what there is to read about it. */
export function SupplementRows({ items, when = true }: { items: SupplementItem[]; /** Off when they're already under the time they're for. */ when?: boolean }) {
  return (
    <ul className="divide-y divide-hairline">
      {items.map((i) => {
        const more = readMore(i)
        return (
          <li key={i.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
            <SupplementIcon id={i.id} />
            <div className="min-w-0 flex-1">
              {more
                ? <a href={more} target="_blank" rel="noreferrer" aria-label={`${i.name}: read about it${inLibrary(i.id) ? " on Examine" : ""}`} className="inline-flex max-w-full items-center gap-0.5 font-medium hover:underline"><span className="truncate">{i.name}</span><ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground" /></a>
                : <p className="truncate font-medium">{i.name}</p>}
              <p className="text-muted-foreground">{doseLine(i)}</p>
              {i.note ? <p className="text-muted-foreground">{i.note}</p> : null}
            </div>
            {when ? <span className="shrink-0 text-muted-foreground">{labelIn(WHEN, i.when)}</span> : null}
          </li>
        )
      })}
    </ul>
  )
}

/** The first few, overlapping. */
export function SupplementFaces({ items, className }: { items: { id: string }[]; className?: string }) {
  return <span className="flex -space-x-2">{items.slice(0, 6).map((i) => <SupplementIcon key={i.id} id={i.id} className={cn("size-9 shadow-[0_0_0_2px_var(--background)]", className)} />)}</span>
}
/** What's in a plan or set at a glance: the first few, then their names. */
export function SupplementGlance({ items }: { items: { id: string; name: string }[] }) {
  return <div className="grid gap-2"><SupplementFaces items={items} /><p className="truncate text-[11px] text-muted-foreground">{items.map((i) => i.name).join(", ")}</p></div>
}
