import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Video } from "lucide-react"
import { CheckInEditor } from "@/components/check-ins/check-in-editor"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { PageBody, PageHeader, TitleSkeleton } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getCheckIn } from "@/lib/data/check-ins"

export const metadata: Metadata = { title: "Check-in" }

const CRUMBS = [{ label: "Calendar", href: "/calendar" }, { label: "Check-ins", href: "/calendar?tab=check-ins" }]

export default function Page({ params }: PageProps<"/check-ins/[id]">) {
  return (
    <Suspense fallback={<><PageHeader crumbs={CRUMBS} title={<TitleSkeleton />} /><PageBody><Skeleton className="h-96 rounded-xl" /></PageBody></>}>
      <CheckIn params={params} />
    </Suspense>
  )
}

async function CheckIn({ params }: { params: PageProps<"/check-ins/[id]">["params"] }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const data = await getCheckIn(id)
  if (!data) notFound()
  const { checkIn, client, event } = data
  return (
    <>
      <PageHeader crumbs={CRUMBS} title={`${client?.name ?? "Check-in"} · ${data.when}`} />
      <PageBody>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="min-w-0">
            <div className="mb-6 flex items-center gap-3">
              {client ? <ClientAvatar name={client.name} src={client.avatar_url} className="size-11" /> : null}
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-semibold">{client ? <Link href={`/clients?client=${client.id}`} className="hover:underline">{client.name}</Link> : "Check-in"}</h2>
                <p className="text-sm text-muted-foreground">{data.when}{client?.goals.length ? ` · ${client.goals.join(", ")}` : ""}</p>
              </div>
              {event?.meet_url ? <Button variant="outline" asChild><a href={event.meet_url} target="_blank" rel="noreferrer"><Video /> Join call</a></Button> : null}
            </div>
            <CheckInEditor id={checkIn.id} notes={checkIn.notes ?? ""} transcript={checkIn.transcript ?? ""} transcriptSource={checkIn.transcript_source} status={checkIn.status} />
          </div>
          <aside>
            <h2 className="mb-2 text-sm font-semibold">Previous check-ins</h2>
            {data.previous.length ? (
              <ul className="grid gap-2">
                {data.previous.map((p) => (
                  <li key={p.id}>
                    <Link href={`/check-ins/${p.id}`} className="block rounded-lg border border-hairline px-3 py-2 text-sm hover:bg-muted/50">
                      <div className="font-medium">{p.when}</div>
                      <div className="line-clamp-3 text-xs text-muted-foreground">{p.notes ?? "No notes"}</div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">This is the first one.</p>}
          </aside>
        </div>
      </PageBody>
    </>
  )
}
