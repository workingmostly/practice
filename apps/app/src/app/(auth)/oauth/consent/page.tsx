import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ConsentCard } from "@/components/auth/consent-card"
import { isLive } from "@/lib/plan"
import { createClient } from "@/lib/supabase/server"

export const metadata: Metadata = { title: "Connect an AI app" }


/**
 * Supabase sends coaches here when an AI app such as Claude asks to connect to their account.
 * Signed-out coaches are sent to sign in first and come back (see proxy.ts).
 */
export default function ConsentPage({ searchParams }: PageProps<"/oauth/consent">) {
  return (
    <Suspense>
      <Consent searchParams={searchParams} />
    </Suspense>
  )
}

async function Consent({ searchParams }: Pick<PageProps<"/oauth/consent">, "searchParams">) {
  const params = await searchParams
  const id = typeof params.authorization_id === "string" ? params.authorization_id : ""
  if (!id) return <Problem text="This link is missing its request. Start connecting again from the AI app." />

  const supabase = await createClient()
  const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(id)
  if (error || !data) return <Problem text="This request has expired or was already answered. Start connecting again from the AI app." />
  // Already approved before: Supabase hands back the address to return to straight away.
  if (!("authorization_id" in data)) redirect(data.redirect_url)

  // Both only return their own practices.
  const [{ data: plans }, { data: practices }] = await Promise.all([supabase.from("practice_plans").select("status"), supabase.from("workspaces").select("*")])
  if (!plans?.some((p) => isLive(p.status)) && !practices?.some((w) => w.unlimited)) {
    return <Problem text={<>Asking AI about your practice is part of Pro. <Link href="/settings?tab=subscription" className="text-foreground underline underline-offset-2">Go Pro</Link>, then connect again from the AI app.</>} />
  }

  let host = ""
  try {
    host = new URL(data.redirect_uri).host
  } catch {}
  return <ConsentCard id={id} app={data.client.name || "An AI app"} email={data.user.email} host={host} failed={Boolean(params.error)} />
}

function Problem({ text }: { text: React.ReactNode }) {
  return (
    <div className="rounded-2xl border bg-background p-6 shadow-sm sm:p-8">
      <h1 className="text-xl font-semibold tracking-tight">Can’t connect</h1>
      <p className="mt-2 text-sm text-muted-foreground">{text}</p>
    </div>
  )
}
