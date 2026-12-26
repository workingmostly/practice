import { cache, Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { PayPage } from "@/components/pay/pay-page"
import { CoachPageLoading } from "@/components/profile/coach-page"
import { cardConfigured } from "@/lib/checkout"
import { formatAmount, type PaymentRequest } from "@/lib/pay"
import { normaliseTheme } from "@/lib/profile-theme"
import { publicSupabase } from "@/lib/supabase/public"

const getRequest = cache(async (token: string): Promise<PaymentRequest | null> => {
  await connection()
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(token)) return null
  const { data, error } = await publicSupabase().rpc("get_payment_request", { p_token: token })
  if (error) throw new Error(error.message)
  const r = data as PaymentRequest | null
  return r && { ...r, theme: normaliseTheme(r.theme), card: r.card && cardConfigured() }
})

/** The preview in WhatsApp and elsewhere: "Pay Jess Carter Coaching · £450.00". */
export async function generateMetadata({ params }: PageProps<"/pay/[token]">): Promise<Metadata> {
  const r = await getRequest((await params).token)
  // Only our address is passed on when leaving, never the private link.
  const base: Metadata = { robots: { index: false, follow: false }, referrer: "origin" }
  if (!r) return { ...base, title: "Payment" }
  const title = `Pay ${r.practice.name} · ${formatAmount(r.amount_pence, r.currency)}`
  const how = r.card && r.bank ? "card, Apple Pay or bank transfer" : r.card ? "card or Apple Pay" : r.bank ? "bank transfer" : null
  const description = [r.description, how].filter(Boolean).join(" · ")
  return { ...base, title: { absolute: title }, description, openGraph: { title, description, siteName: "Practice" } }
}

/** Where a client pays a payment request. Whoever has the link can see it and pay; nothing else. */
export default function Page({ params }: PageProps<"/pay/[token]">) {
  return (
    <Suspense fallback={<CoachPageLoading />}>
      <Pay params={params} />
    </Suspense>
  )
}

async function Pay({ params }: Pick<PageProps<"/pay/[token]">, "params">) {
  const { token } = await params
  const request = await getRequest(token)
  if (!request) notFound()
  return <PayPage token={token} request={request} />
}
