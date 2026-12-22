import { connection, NextResponse } from "next/server"
import { getScope } from "@/lib/dal"
import { env } from "@/lib/env"
import { stripe, stripeConfigured } from "@/lib/stripe"
import { createServiceClient } from "@/lib/supabase/server"

/** Starts (or resumes) Stripe onboarding for the coach's own Standard account. */
export async function GET() {
  await connection()
  if (!stripeConfigured() || !env.supabaseSecretKey) return NextResponse.redirect(new URL("/billing?tab=methods&stripe=unavailable", env.siteUrl))
  const { workspace, wsId } = await getScope()
  if (workspace.role !== "owner") return NextResponse.redirect(new URL("/billing?tab=methods&stripe=owner", env.siteUrl))
  const admin = createServiceClient()
  let { data: acct } = await admin.from("stripe_accounts").select("account_id").eq("workspace_id", wsId).maybeSingle()
  try {
    if (!acct) {
      const created = await stripe<{ id: string }>("POST", "accounts", {
        type: "standard",
        business_profile: { name: workspace.name },
        metadata: { practice_workspace_id: wsId },
      })
      await admin.from("stripe_accounts").insert({ workspace_id: wsId, account_id: created.id })
      acct = { account_id: created.id }
    }
    const link = await stripe<{ url: string }>("POST", "account_links", {
      account: acct.account_id,
      type: "account_onboarding",
      refresh_url: new URL("/api/stripe/connect", env.siteUrl).toString(),
      return_url: new URL("/api/stripe/return", env.siteUrl).toString(),
    })
    return NextResponse.redirect(link.url)
  } catch (e) {
    console.error("Stripe connect", e instanceof Error ? e.message : e)
    return NextResponse.redirect(new URL("/billing?tab=methods&stripe=unavailable", env.siteUrl))
  }
}
