import { NextResponse } from "next/server"
import { getScope } from "@/lib/dal"
import { env } from "@/lib/env"
import { registerPayDomains } from "@/lib/checkout"
import { stripe } from "@/lib/stripe"
import { createServiceClient } from "@/lib/supabase/server"

/** Stripe sends the coach back here after onboarding: record whether they can take payments. */
export async function GET() {
  const { wsId } = await getScope()
  const admin = createServiceClient()
  const { data: acct } = await admin.from("stripe_accounts").select("account_id").eq("workspace_id", wsId).maybeSingle()
  if (acct) {
    const a = await stripe<{ charges_enabled: boolean; details_submitted: boolean }>("GET", `accounts/${acct.account_id}`)
    await admin.from("stripe_accounts").update({ charges_enabled: a.charges_enabled, details_submitted: a.details_submitted, updated_at: new Date().toISOString() }).eq("workspace_id", wsId)
    if (a.charges_enabled) await registerPayDomains(acct.account_id)
  }
  return NextResponse.redirect(new URL("/billing?tab=methods&stripe=returned", env.siteUrl))
}
