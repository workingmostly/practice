import { Suspense } from "react"
import type { Metadata } from "next"
import { PageBody, PageHeader } from "@/components/page-header"
import { StackEditor } from "@/components/supplements/stack-editor"
import { Skeleton } from "@/components/ui/skeleton"
import { listSupplements } from "@/lib/data/supplements"
import { GROUPS, MOST, newItem } from "@/lib/supplements"

export const metadata: Metadata = { title: "New stack" }

export default function Page({ searchParams }: PageProps<"/nutrition/supplements/new">) {
  return (
    <Suspense fallback={<><PageHeader title="New stack" /><PageBody><Skeleton className="h-96 max-w-2xl rounded-xl" /></PageBody></>}>
      <NewStack searchParams={searchParams} />
    </Suspense>
  )
}

/** `?add=creatine,omega-3` starts it with the ones ticked in the library. */
async function NewStack({ searchParams }: Pick<PageProps<"/nutrition/supplements/new">, "searchParams">) {
  const { add } = await searchParams
  const { own } = await listSupplements()
  const all = [...own.map((o) => ({ id: o.id, name: o.name, link: o.link_url })), ...GROUPS.flatMap((g) => g.items)]
  const ids = [...new Set(typeof add === "string" ? add.split(",") : [])].slice(0, MOST)
  return <StackEditor own={own} clients={[]} start={ids.flatMap((id) => { const s = all.find((x) => x.id === id); return s ? [newItem(s)] : [] })} />
}
