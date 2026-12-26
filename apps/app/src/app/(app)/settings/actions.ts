"use server"

import { disconnectOwnDomain, domainsConfigured } from "@/lib/domain-connect"
import { endPlanNow } from "@/lib/practice-billing"
import { revalidatePath, updateTag } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { getScope, getUser } from "@/lib/dal"
import { handleProblem } from "@/lib/handle"
import { profileTag } from "@/lib/data/public-profile"
import { createClient, createServiceClient } from "@/lib/supabase/server"
import { env } from "@/lib/env"
import { isOffer, toOffers } from "@/lib/offers"
import { revokeGoogle } from "@/lib/google"
import { disconnectGoogle, googleRefreshToken } from "@/lib/google-calendar"

const Business = z.object({
  name: z.string().trim().min(1, "Add your practice name.").max(80),
  handle: z.string().trim().toLowerCase(),
  timezone: z.string().refine((tz) => Intl.supportedValuesOf("timeZone").includes(tz) || tz === "UTC", "Choose a time zone."),
  currency: z.enum(["GBP", "EUR", "USD", "AUD", "CAD", "NZD"]),
  coaches: z.array(z.string()).transform((v) => v.filter(isOffer)).refine((v) => v.length > 0, "Tick at least one thing you coach.").transform((v) => [...toOffers(v)]),
})

export async function saveBusiness(input: z.input<typeof Business>): Promise<{ error?: string }> {
  const parsed = Business.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const b = parsed.data
  const { supabase, wsId, workspace } = await getScope()
  if (workspace.role !== "owner") return { error: "Only the owner can change practice details." }
  if (b.handle !== workspace.handle) {
    const problem = handleProblem(b.handle)
    if (problem) return { error: problem }
    const { data: free, error } = await supabase.rpc("handle_available", { p_handle: b.handle })
    if (error) return { error: "Couldn't check that address. Please try again." }
    if (!free) return { error: "That address is taken. Try another." }
  }
  const { error } = await supabase.from("workspaces").update(b).eq("id", wsId)
  if (error) return { error: error.code === "23505" ? "That address is taken. Try another." : "Couldn't save. Please try again." }
  updateTag(profileTag(workspace.handle))
  updateTag(profileTag(b.handle))
  revalidatePath("/", "layout")
  return {}
}

/** The practice's image: shown next to its name in the sidebar and on the public profile. */
export async function setPracticeImage(url: string | null): Promise<{ error?: string }> {
  const { supabase, wsId, workspace } = await getScope()
  if (workspace.role !== "owner") return { error: "Only the owner can change the practice image." }
  const base = `${env.supabaseUrl}/storage/v1/object/public/public-images/${wsId}/`
  if (url !== null && !url.startsWith(base)) return { error: "Upload the image again." }
  const { error } = await supabase.from("workspaces").update({ logo_url: url }).eq("id", wsId)
  if (error) return { error: "Couldn't save the image." }
  updateTag(profileTag(workspace.handle))
  revalidatePath("/", "layout")
  return {}
}

export async function disconnect(provider: string) {
  const { supabase, wsId, workspace } = await getScope()
  if (workspace.role !== "owner") return
  if (provider === "google" && env.supabaseSecretKey) {
    await disconnectGoogle(wsId)
  } else {
    await supabase.from("integrations").update({ status: "disconnected", secret_id: null }).eq("workspace_id", wsId).eq("provider", provider)
  }
  revalidatePath("/", "layout")
}

/**
 * Deletes the business and everything in it. With the service key configured it also deletes
 * the sign-in itself; without it, the person is signed out and can't get back to the data.
 */
export async function deleteAccount(confirmHandle: string): Promise<{ error?: string }> {
  const { supabase, wsId, workspace } = await getScope()
  const user = await getUser()
  if (workspace.role !== "owner") return { error: "Only the owner can delete the practice." }
  if (confirmHandle.trim().toLowerCase() !== workspace.handle) return { error: `Type ${workspace.handle} to confirm.` }
  const googleToken = env.supabaseSecretKey ? await googleRefreshToken(wsId) : null
  // First, so a deleted practice is never charged again.
  try {
    await endPlanNow(supabase, wsId)
  } catch (e) {
    console.error("endPlanNow", e instanceof Error ? e.message : e)
    return { error: "Couldn't end your Practice subscription, so nothing was deleted. Please try again." }
  }
  if (domainsConfigured()) await disconnectOwnDomain(wsId).catch((e) => console.error("disconnectOwnDomain", e instanceof Error ? e.message : e))
  const { error } = await supabase.from("workspaces").delete().eq("id", wsId)
  if (error) return { error: "Couldn't delete. Please try again." }
  if (googleToken) await revokeGoogle(googleToken)
  updateTag(profileTag(workspace.handle))
  if (env.supabaseSecretKey) {
    const admin = createServiceClient()
    await admin.storage.from("public-images").list(wsId).then(async ({ data }) => {
      if (data?.length) await admin.storage.from("public-images").remove(data.map((f) => `${wsId}/${f.name}`))
    })
    await admin.auth.admin.deleteUser(user.id)
  }
  await supabase.auth.signOut()
  redirect("/login?deleted=1")
}

/** Stops an AI app (such as Claude) reading the practice: ends its sessions and refresh tokens. */
export async function disconnectAiApp(clientId: string): Promise<{ error?: string }> {
  if (!z.uuid().safeParse(clientId).success) return { error: "Unknown app." }
  const supabase = await createClient()
  const { error } = await supabase.auth.oauth.revokeGrant({ clientId })
  if (error) return { error: "Couldn’t disconnect it. Please try again." }
  revalidatePath("/settings")
  return {}
}
