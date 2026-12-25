"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Pencil, Pill, Plus } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { CopyNutritionLink } from "@/components/nutrition/copy-link"
import { Button } from "@/components/ui/button"
import type { ClientDetail } from "@/lib/data/clients"
import { formatDay } from "@/lib/format"
import { ANSWERS, byTimeOfDay, labelIn } from "@/lib/supplements"
import { SupplementRows } from "./supplement-rows"

/** What a client takes, on their Nutrition tab, and how they say they're getting on with it. */
export function ClientSupplements({ detail, showLink }: { detail: ClientDetail; /** When there's no food diary section to copy their link from. */ showLink: boolean }) {
  const { client, supplements: s } = detail
  const edit = `/clients/${client.id}/supplements${usePathname() === "/clients" ? "" : "?from=page"}`
  const first = client.name.split(" ")[0]
  return (
    <section className="mb-7">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">Supplements</h3>
        {s.items.length ? (
          <div className="flex gap-2">
            {showLink ? <CopyNutritionLink name={client.name} link={detail.nutritionLink} /> : null}
            <Button size="sm" variant="outline" asChild><Link href={edit}><Pencil /> Edit</Link></Button>
          </div>
        ) : null}
      </div>
      {s.items.length ? (
        <div className="rounded-xl border border-hairline">
          <SupplementRows items={byTimeOfDay(s.items)} />
          {s.notes ? <p className="border-t border-hairline px-3.5 py-3 text-sm whitespace-pre-line text-muted-foreground">{s.notes}</p> : null}
          <div className="border-t border-hairline bg-muted/40 px-3.5 py-3 text-sm">
            {s.answer && s.answeredAt ? (
              <>
                <p><span className="text-muted-foreground">Taking them:</span> <span className="font-medium">{labelIn(ANSWERS, s.answer)}</span> <span className="text-muted-foreground">· {formatDay(s.answeredAt, detail.timezone)}</span></p>
                {s.answerNote ? <p className="mt-1 whitespace-pre-line">“{s.answerNote}”</p> : null}
              </>
            ) : <p className="text-muted-foreground">{first} hasn’t said how it’s going yet. They’re asked on the link you send them.</p>}
          </div>
        </div>
      ) : (
        <EmptyState icon={Pill} title="No supplements yet" size="compact" className="max-w-none rounded-lg border border-dashed border-hairline py-6" actions={<Button size="sm" variant="outline" asChild><Link href={edit}><Plus /> Add supplements</Link></Button>} />
      )}
    </section>
  )
}
