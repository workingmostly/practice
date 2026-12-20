import { connection, NextResponse } from "next/server"
import { createServiceClient } from "@/lib/supabase/server"
import { issueDuePayments } from "@/lib/subscriptions"

/**
 * Daily (vercel.json): issues the payment requests due today for bank transfer and manual
 * subscriptions. Vercel sends CRON_SECRET; with it set, nothing else can run this. Running it is
 * harmless anyway: it only issues requests that are due, once each.
 */
export async function GET(request: Request) {
  // Runs on every call, never built ahead.
  await connection()
  const secret = process.env.CRON_SECRET
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 })
  }
  const issued = await issueDuePayments(createServiceClient())
  return NextResponse.json({ issued })
}
