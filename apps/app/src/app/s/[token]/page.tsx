import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { CoachPageLoading } from "@/components/profile/coach-page"
import { WaiverPage } from "@/components/waivers/waiver-page"
import { getWaiver } from "./actions"

export const metadata: Metadata = { title: "Waiver", robots: { index: false, follow: false }, referrer: "no-referrer" }

/**
 * A client's waiver link: health questions, the agreement and somewhere to sign. Once signed it shows what they
 * agreed to, but never their health answers, as whoever has the link can open it.
 */
export default function Page({ params }: PageProps<"/s/[token]">) {
  return (
    <Suspense fallback={<CoachPageLoading />}>
      <Waiver params={params} />
    </Suspense>
  )
}

async function Waiver({ params }: Pick<PageProps<"/s/[token]">, "params">) {
  const { token } = await params
  await connection()
  if (!/^[0-9a-f-]{36}$/.test(token)) notFound()
  const { data, error } = await getWaiver(token)
  if (error) throw new Error(error)
  if (!data) notFound()
  return <WaiverPage token={token} initial={data} />
}
