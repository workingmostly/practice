import { connection, NextResponse } from "next/server"
import { createServiceClient } from "@/lib/supabase/server"
import { finishDomains } from "@/lib/domain-connect"
import { forgetOldNotices } from "@/lib/notify"
import { syncAllPlans } from "@/lib/practice-billing"
import { issueDuePayments } from "@/lib/subscriptions"

/**
 * Daily (vercel.json): issues the payment requests due today for bank transfer and manual
 * subscriptions, and checks what coaches pay Practice matches their clients, finishes
 * connecting coaches' own domains, and clears old notification records. Vercel sends CRON_SECRET; with it set, nothing else can run this. Running it is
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
  return NextResponse.json({ issued, plans, domains })
}
