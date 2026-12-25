import { ArrowUpRight, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { MEALS, type PlanDocument } from "@/lib/nutrition"
import { FOOD_LISTS, type Extras } from "@/lib/plan-extras"

/** The parts of a client's plan that are for reading rather than logging. */
export function MyPlan({ extras, documents, notes, link }: { extras: Extras; documents: PlanDocument[]; notes: string | null; link: string | null }) {
  return (
    <div className="mt-5 grid gap-7">
      {notes || link ? <FromCoach notes={notes} link={link} /> : null}
      {extras.meals ? (
        <Part title="Meals">
          <div className="grid gap-4">
            {MEALS.filter((m) => extras.meals![m.value].length).map((m) => (
              <div key={m.value}>
                <p className="mb-1.5 text-sm text-muted-foreground">{m.label}{extras.meals![m.value].length > 1 ? ", pick one" : ""}</p>
                <ul className="divide-y divide-hairline rounded-xl border border-hairline">{extras.meals![m.value].map((o, i) => <li key={i} className="px-3.5 py-2.5 text-sm">{o}</li>)}</ul>
              </div>
            ))}
          </div>
        </Part>
      ) : null}
      {extras.foods ? (
        <Part title="Foods">
          <div className="grid gap-4">
            {FOOD_LISTS.filter((l) => extras.foods![l.value].length).map((l) => (
              <div key={l.value}>
                <p className="mb-1.5 text-sm text-muted-foreground">{l.label}</p>
                <ul className="divide-y divide-hairline rounded-xl border border-hairline">
                  {extras.foods![l.value].map((f, i) => <li key={i} className="px-3.5 py-2.5"><p className="text-sm font-medium">{f.name}</p>{f.note ? <p className="text-sm text-muted-foreground">{f.note}</p> : null}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </Part>
      ) : null}
      {documents.length ? (
        <Part title="To read">
          <ul className="divide-y divide-hairline rounded-xl border border-hairline">
            {documents.map((d) => (
              <li key={d.id}>
                <a href={d.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-3.5 py-2.5 text-sm hover:bg-muted/50">
                  <FileText className="size-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1 font-medium">{d.title}</span><ArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
                </a>
              </li>
            ))}
          </ul>
        </Part>
      ) : null}
    </div>
  )
}

const Part = ({ title, children }: { title: string; children: React.ReactNode }) => <section><h2 className="mb-2 text-base font-semibold">{title}</h2>{children}</section>

export function FromCoach({ notes, link }: { notes: string | null; link: string | null }) {
  return (
    <section className="rounded-2xl bg-muted/50 p-4">
      <h2 className="text-sm font-semibold">From your coach</h2>
      {notes ? <p className="mt-1.5 text-sm whitespace-pre-line text-muted-foreground">{notes}</p> : null}
      {link ? <Button asChild variant="outline" size="sm" className="mt-3"><a href={link} target="_blank" rel="noreferrer">Open your full plan <ArrowUpRight /></a></Button> : null}
    </section>
  )
}
