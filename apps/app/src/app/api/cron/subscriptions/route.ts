import { connection, NextResponse } from "next/server"
import { createServiceClient } from "@/lib/supabase/server"
import { finishDomains } from "@/lib/domain-connect"
import { forgetOldNotices } from "@/lib/notify"
import { syncAllPlans } from "@/lib/practice-billing"
import { sendSummary } from "@/lib/team"
import { issueDuePayments } from "@/lib/subscriptions"

/**
 * Daily (vercel.json): issues the payment requests due today for bank transfer and manual
 * subscriptions, and checks what coaches pay Practice matches their clients, finishes
 * connecting coaches' own domains, clears old notification records, and sends our own team yesterday's numbers. Vercel sends CRON_SECRET; with it set, nothing else can run this. Running it is
 * harmless anyway: it only issues requests that are due, once each, and corrects seats that are wrong.
 */
export async function GET(request: Request) {
  // Runs on every call, never built ahead.
  await connection()
  const secret = process.env.CRON_SECRET
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 })
  }
  const issued = await issueDuePayments(createServiceClient())
  const plans = await syncAllPlans()
  const domains = await finishDomains()
  await forgetOldNotices()
  await sendSummary().catch((e) => console.error("sendSummary", e instanceof Error ? e.message : e))
  return NextResponse.json({ issued, plans, domains })
}
