import "server-only"
import type { SupabaseClient } from "@supabase/supabase-js"
import { emailConfigured, sendEmail } from "@/lib/email"
import { emailHtml } from "@/lib/email-html"
import { env } from "@/lib/env"
import { isLive, pounds } from "@/lib/plan"
import { REFERRALS_NEEDED, REWARD_PENCE } from "@/lib/referrals"
import { stripe } from "@/lib/stripe"
import type { Database } from "@/lib/supabase/types"

type Db = SupabaseClient<Database>

/**
 * For a practice whose paid plan is running, each time we ask Stripe about it: counts it towards whoever referred it, once
 * it's paid something, and takes anything it's earned itself off its next bill. Doing it again changes nothing.
 */
export async function settleReferrals(admin: Db, wsId: string, customer: string) {
  await countPayment(admin, wsId, customer)
  await applyRewards(admin, wsId)
}

async function countPayment(admin: Db, wsId: string, customer: string) {
  const { data: owners } = await admin.from("workspace_members").select("user_id").eq("workspace_id", wsId).eq("role", "owner")
  const { data: waiting } = await admin.from("referrals").select("id").in("user_id", (owners ?? []).map((o) => o.user_id)).is("paid_at", null).limit(1)
  if (!waiting?.length) return
  const { data: bills } = await stripe<{ data: { amount_paid: number }[] }>("GET", "invoices", { customer, status: "paid", limit: 20 })
  // Money, not a bill that a reward or a discount covered.
  if (!bills.some((b) => b.amount_paid > 0)) return
  const { data: won, error } = await admin.rpc("referral_paid", { p_workspace: wsId, p_every: REFERRALS_NEEDED, p_pence: REWARD_PENCE })
  if (error) throw new Error(error.message)
  for (const r of won ?? []) {
    // The daily check takes it off if this doesn't.
    const applied = await applyRewards(admin, r.workspace_id).catch((e) => { console.error("applyRewards", e instanceof Error ? e.message : e); return false })
    await tellReferrer(admin, r.workspace_id, r.number, applied).catch((e) => console.error("tellReferrer", e instanceof Error ? e.message : e))
  }
}

type Credit = { ending_balance: number; metadata: Record<string, string> | null }
/**
 * Puts what a practice has earned on its Stripe balance, which comes off its next bill and carries on to the one after if
 * there's any left. Waits until there's a next bill for it to come off. Returns whether everything they've earned is on there.
 */
async function applyRewards(admin: Db, wsId: string): Promise<boolean> {
  const { data: rewards } = await admin.from("referral_rewards").select("number, pence").eq("workspace_id", wsId).is("applied_at", null).order("number")
  if (!rewards?.length) return true
  const [{ data: plan }, { data: ws }] = await Promise.all([
    admin.from("practice_plans").select("stripe_customer_id, status, cancel_at_period_end").eq("workspace_id", wsId).maybeSingle(),
    admin.from("workspaces").select("unlimited").eq("id", wsId).maybeSingle(),
  ])
  if (!plan?.stripe_customer_id || !isLive(plan.status) || plan.cancel_at_period_end || ws?.unlimited) return false
  const path = `customers/${plan.stripe_customer_id}/balance_transactions`
  const { data: given } = await stripe<{ data: Credit[] }>("GET", path, { limit: 100 })
  for (const { number, pence } of rewards) {
    // Already there if we were cut off before writing it down.
    if (!given.some((g) => g.metadata?.referral_reward === String(number))) {
      const made = await stripe<Credit>("POST", path, {
        amount: -pence, currency: "gbp", description: `Referral reward: ${REFERRALS_NEEDED} coaches went Pro`, metadata: { referral_reward: String(number) },
      }, undefined, `referral-${wsId}-${number}`)
      await admin.from("practice_plans").update({ credit_pence: Math.max(0, -made.ending_balance) }).eq("workspace_id", wsId)
    }
    const { error } = await admin.from("referral_rewards").update({ applied_at: new Date().toISOString() }).eq("workspace_id", wsId).eq("number", number)
    if (error) throw new Error(error.message)
  }
  return true
}

/** Like a receipt, it isn't one of the notices they can turn off. */
async function tellReferrer(admin: Db, wsId: string, number: number, applied: boolean) {
  if (!emailConfigured()) return
  const { data: owner } = await admin.from("workspace_members").select("user_id").eq("workspace_id", wsId).eq("role", "owner").limit(1).maybeSingle()
  const { data } = owner ? await admin.auth.admin.getUserById(owner.user_id) : { data: null }
  if (!data?.user?.email) return
  const off = pounds(REWARD_PENCE), title = `You’ve earned ${off} off`
  const body = `${REFERRALS_NEEDED} ${number > 1 ? "more " : ""}coaches you referred have gone Pro. ${applied ? "It comes off your next bill for Practice." : "It’s yours when you go Pro."} Thank you for spreading the word.`
  const url = `${env.siteUrl}/settings?tab=referrals`
  await sendEmail({
    to: data.user.email, subject: title, text: `${body}\n\nSee your referrals: ${url}`, key: `referral:${wsId}:${number}`,
    html: emailHtml({ siteUrl: env.siteUrl, title, body, url, button: "See your referrals", footer: "You’re getting this because you shared your Practice link." }),
  })
}
