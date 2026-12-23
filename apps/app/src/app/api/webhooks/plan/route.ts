import { NextResponse } from "next/server"
import { refreshPlan } from "@/lib/practice-billing"
import { verifyStripeSignature } from "@/lib/stripe"
import { createServiceClient } from "@/lib/supabase/server"

/**
 * Stripe on what coaches pay Practice: events on Practice's own account ("Your account" in Stripe), so
 * it's a separate webhook from /api/webhooks/stripe, with its own signing secret. Whatever happened, we
 * ask Stripe how things stand now, so events arriving late or out of order do no harm. It doesn't touch
 * the number of seats: right after paying, the client they paid for may not have been added yet.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_PLAN_WEBHOOK_SECRET
  if (!secret) return NextResponse.json({ error: "not configured" }, { status: 503 })
  const payload = await request.text()
  if (!verifyStripeSignature(payload, request.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "bad signature" }, { status: 400 })
  }
  const event = JSON.parse(payload) as { account?: string; data: { object: { customer?: string | { id: string } | null } } }
  const customer = event.data.object.customer
  const id = typeof customer === "string" ? customer : customer?.id
  if (id && !event.account) {
    const { data: row } = await createServiceClient().from("practice_plans").select("workspace_id").eq("stripe_customer_id", id).maybeSingle()
    if (row) await refreshPlan(row.workspace_id)
  }
  return NextResponse.json({ received: true })
}
