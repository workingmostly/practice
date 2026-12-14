import { Suspense } from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Skeleton } from "@/components/ui/skeleton"
import { getUser } from "@/lib/dal"
import { createClient } from "@/lib/supabase/server"
import { OnboardingForm } from "./onboarding-form"

export const metadata: Metadata = { title: "Set up" }

export default function OnboardingPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[380px] rounded-2xl" />}>
      <Onboarding />
    </Suspense>
  )
}

async function Onboarding() {
  const user = await getUser()
  const supabase = await createClient()
  const { count } = await supabase
    .from("workspace_members")
    .select("workspace_id", { count: "exact", head: true })
    .eq("user_id", user.id)
  if (count) redirect("/home")
  return <OnboardingForm suggestedName={user.name ? `${user.name} Coaching` : ""} />
}
