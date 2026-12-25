import { Suspense } from "react"
import type { Metadata } from "next"
import { PageBody, PageHeader } from "@/components/page-header"
import { ChooseSupplements } from "@/components/supplements/choose-supplements"
import { StackEditor } from "@/components/supplements/stack-editor"
import { Skeleton } from "@/components/ui/skeleton"
import { listSupplements } from "@/lib/data/supplements"
import { fromTemplate, GROUPS, MOST, newItem } from "@/lib/supplements"

export const metadata: Metadata = { title: "New supplement plan" }

export default function Page({ searchParams }: PageProps<"/nutrition/supplements/new">) {
  return (
    <Suspense fallback={<><PageHeader title="New plan" /><PageBody><Skeleton className="h-96 max-w-2xl rounded-xl" /></PageBody></>}>
      <NewStack searchParams={searchParams} />
    </Suspense>
  )
}

/** Choose from the library first, then set the doses. `?add=creatine,omega-3` has chosen, and `?template=` starts from one of ours. */
async function NewStack({ searchParams }: Pick<PageProps<"/nutrition/supplements/new">, "searchParams">) {
  const { add, template } = await searchParams
  const { own, uses } = await listSupplements()
  const from = typeof template === "string" ? fromTemplate(template) : undefined
  if (from) return <StackEditor key={`t:${template}`} own={own} uses={uses} clients={[]} start={from} />
  const all = [...own.map((o) => ({ id: o.id, name: o.name, link: o.link_url })), ...GROUPS.flatMap((g) => g.items)]
  const ids = [...new Set(typeof add === "string" ? add.split(",") : [])].slice(0, MOST)
  const items = ids.flatMap((id) => { const s = all.find((x) => x.id === id); return s ? [newItem(s)] : [] })
  if (!items.length) return <ChooseSupplements own={own} uses={uses} />
  return <StackEditor key={ids.join()} own={own} uses={uses} clients={[]} start={{ name: "", items }} />
}
