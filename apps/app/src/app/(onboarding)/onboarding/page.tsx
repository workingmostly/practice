import { Suspense } from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Wizard } from "@/components/onboarding/wizard"
import { STEPS, type StepKey } from "@/lib/onboarding"
import { openSeats } from "@/lib/plan"
import { getPlan } from "@/lib/data/plan"
import { getUser, hasAccess } from "@/lib/dal"
import { toOffers } from "@/lib/offers"
import { referralCode } from "@/lib/referrals"
import { createClient } from "@/lib/supabase/server"
import { tellNewcomer } from "@/lib/team"
import type { Tables } from "@/lib/supabase/types"

export const metadata: Metadata = { title: "Set up your practice" }

/**
 * A new coach's first few minutes. The first step creates the practice; each one after saves as it goes, so
 * they can leave at any point and pick the rest up from Home's checklist.
 */
export default function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-sidebar" />}>
      <Onboarding searchParams={searchParams} />
    </Suspense>
  )
}

async function Onboarding({ searchParams }: Pick<PageProps<"/onboarding">, "searchParams">) {
  const [user, supabase, sp] = await Promise.all([getUser(), createClient(), searchParams])
  const { data } = await supabase.from("workspace_members").select("role, workspaces(*)").eq("user_id", user.id).order("created_at").limit(1).maybeSingle()
  const ws = data?.workspaces as Tables<"workspaces"> | null | undefined
  const wanted = STEPS.find((s) => s === sp.step && s !== "practice")
  // Someone who's already set up only comes back here part-way through.
  if (ws && (!wanted || data?.role !== "owner")) redirect("/home")
  if (!ws) {
    // Before the waitlist, which can last longer than anything their browser would remember.
    const ref = referralCode(typeof sp.ref === "string" ? sp.ref : null)
    if (ref) {
      const { error } = await supabase.rpc("claim_referral", { p_code: ref })
      if (error) console.error("claim_referral", error.message)
    }
    const access = await hasAccess()
    tellNewcomer(user, access)
    if (!access) redirect("/waitlist")
  }
  const step: StepKey = ws && wanted ? wanted : "practice"
  return (
    <Wizard
      step={step}
      userName={user.name}
      seats={ws && step === "switch" ? openSeats(await getPlan()) : 0}
      practice={ws ? { name: ws.name, handle: ws.handle, photo: ws.logo_url, offers: ws.coaches ? toOffers(ws.coaches) : [], apps: ws.apps ?? [] } : null}
    />
  )
}
