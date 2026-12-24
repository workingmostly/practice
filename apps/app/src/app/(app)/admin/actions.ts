"use server"

import { revalidatePath, updateTag } from "next/cache"
import { after } from "next/server"
import { z } from "zod"
import { isPlatformAdmin } from "@/lib/data/admin"
import { profileTag } from "@/lib/data/public-profile"
import { sendEmail } from "@/lib/email"
import { env } from "@/lib/env"
import { approvedEmail, inviteEmail } from "@/lib/invite"
import { endPlanNow, refreshPlan, syncSeats } from "@/lib/practice-billing"
import { createClient, createServiceClient } from "@/lib/supabase/server"

// The database checks every one of these too; this just gives a clearer message first.
const Email = z.string().trim().toLowerCase().email("Enter a valid email address.")

async function run(fn: "admin_invite" | "admin_uninvite" | "admin_remove_from_waitlist", email: string): Promise<{ error?: string }> {
  const parsed = Email.safeParse(email)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  if (!(await isPlatformAdmin())) return { error: "Only Practice admins can do that." }
  const supabase = await createClient()
  const { error } = await supabase.rpc(fn, { p_email: parsed.data })
  if (error) return { error: "Couldn't save. Please try again." }
  revalidatePath("/admin")
  return {}
}

/**
 * Let an address in, adding it to the waitlist if it isn't there, and email them where to go: to set up their
 * practice if they've already signed up, or to create an account if not. Doing it again sends another email. `emailed` is false if they were let in but the email couldn't be sent.
 */
export async function invite(email: string): Promise<{ error?: string; emailed?: boolean }> {
  const parsed = Email.safeParse(email)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  if (!(await isPlatformAdmin())) return { error: "Only Practice admins can do that." }
  const to = parsed.data
  const { data: accounts, error } = await (await createClient()).rpc("admin_accounts")
  if (error) return { error: "Couldn't check that address. Please try again." }
  const account = accounts.find((a) => a.email?.toLowerCase() === to)
  if (account?.workspace_id) return { error: "They already have a practice." }
  const res = await run("admin_invite", to)
  if (res.error) return res
  try {
    await sendEmail({ to, ...(account ? approvedEmail(env.siteUrl) : inviteEmail(env.siteUrl)) })
    return { emailed: true }
  } catch (e) {
    console.error("Invite email failed", e instanceof Error ? e.message : e)
    return { emailed: false }
  }
}

/** Take an invite back. An account that already exists keeps working. */
export async function uninvite(email: string) {
  return run("admin_uninvite", email)
}

/** Take an address off the waitlist, along with the account they made to join it. */
export async function removeFromWaitlist(email: string) {
  return run("admin_remove_from_waitlist", email)
}

const ExtraSeats = z.object({ workspaceId: z.uuid(), seats: z.number().int().min(0).max(500) })

/** Gives a practice free seats on top of the usual ones. If it's paying, its next bill follows. */
export async function setExtraSeats(input: z.input<typeof ExtraSeats>): Promise<{ error?: string }> {
  const parsed = ExtraSeats.safeParse(input)
  if (!parsed.success) return { error: "Choose a number from 0 to 500." }
  if (!(await isPlatformAdmin())) return { error: "Only Practice admins can do that." }
  const { workspaceId, seats } = parsed.data
  const supabase = await createClient()
  const { error } = await supabase.rpc("admin_set_extra_seats", { p_workspace: workspaceId, p_seats: seats })
  if (error) return { error: "Couldn't save. Please try again." }
  after(() => syncSeats(workspaceId))
  revalidatePath("/admin")
  return {}
}

const Perks = z.object({ workspaceId: z.uuid(), handle: z.string().max(40), founder: z.boolean().optional(), unlimited: z.boolean().optional() })

/**
 * Marks a practice as a founder, or gives it every client and everything in Pro for free, or takes either
 * back. If it was paying, that stops straight away.
 */
export async function setPerks(input: z.input<typeof Perks>): Promise<{ error?: string }> {
  const parsed = Perks.safeParse(input)
  if (!parsed.success) return { error: "Something went wrong." }
  if (!(await isPlatformAdmin())) return { error: "Only Practice admins can do that." }
  const { workspaceId, handle, founder, unlimited } = parsed.data
  const supabase = await createClient()
  const { error } = await supabase.rpc("admin_set_perks", { p_workspace: workspaceId, p_founder: founder ?? null, p_unlimited: unlimited ?? null })
  if (error) return { error: "Couldn't save. Please try again." }
  // Pro decides whether their profile shows "Powered by Practice", and whether their own domain works.
  if (unlimited !== undefined) updateTag(profileTag(handle))
  revalidatePath("/admin")
  if (unlimited) {
    try {
      await endPlanNow(createServiceClient(), workspaceId)
      await refreshPlan(workspaceId)
    } catch (e) {
      console.error("setPerks", e instanceof Error ? e.message : e)
      return { error: "They're unlimited now, but their subscription didn't cancel. We'll try again tonight, or you can cancel it in Stripe." }
    }
  }
  return {}
}

const Review = z.object({
  id: z.uuid(),
  decision: z.enum(["verified", "rejected", "unverified"]),
  method: z.enum(["register", "certificate"]).nullable(),
  note: z.string().trim().max(500).nullable(),
  handle: z.string().max(40),
})

/**
 * Record a decision on a qualification: verified (and how it was checked), rejected (with a note
 * the coach sees) or unverified, to take a verification back. The database records who and when.
 */
export async function reviewQualification(input: z.input<typeof Review>): Promise<{ error?: string }> {
  const parsed = Review.safeParse(input)
  if (!parsed.success) return { error: "Something went wrong." }
  const r = parsed.data
  if (r.decision === "verified" && !r.method) return { error: "Say how you checked it." }
  if (r.decision === "rejected" && !r.note) return { error: "Add a note so the coach knows what to fix." }
  if (!(await isPlatformAdmin())) return { error: "Only Practice admins can do that." }
  const supabase = await createClient()
  const { error } = await supabase.rpc("admin_review_qualification", { p_id: r.id, p_decision: r.decision, p_method: r.method, p_note: r.note })
  if (error) return { error: error.message.includes("no ") ? `Can't verify that way: ${error.message}.` : "Couldn't save. Please try again." }
  updateTag(profileTag(r.handle))
  revalidatePath("/admin")
  return {}
}

/** A short-lived link to a coach's certificate. Storage only allows it for Practice admins (and the practice itself). */
export async function adminCertificateLink(path: string): Promise<{ url?: string; error?: string }> {
  if (!(await isPlatformAdmin())) return { error: "Only Practice admins can do that." }
  const supabase = await createClient()
  const { data, error } = await supabase.storage.from("certificates").createSignedUrl(path, 120)
  if (error || !data) return { error: "Couldn't open that certificate." }
  return { url: data.signedUrl }
}

const IdentityDecision = z.object({
  workspaceId: z.uuid(),
  decision: z.enum(["verified", "rejected", "unverified"]),
  note: z.string().trim().max(500).nullable(),
  handle: z.string().max(40),
})

/**
 * Record whether a practice is real: verified, rejected (with a note the coach sees) or unverified,
 * to take the tick back. The database records who and when.
 */
export async function reviewIdentity(input: z.input<typeof IdentityDecision>): Promise<{ error?: string }> {
  const parsed = IdentityDecision.safeParse(input)
  if (!parsed.success) return { error: "Something went wrong." }
  const r = parsed.data
  if (r.decision === "rejected" && !r.note) return { error: "Add a note so the coach knows what to do." }
  if (!(await isPlatformAdmin())) return { error: "Only Practice admins can do that." }
  const supabase = await createClient()
  const { error } = await supabase.rpc("admin_review_identity", { p_workspace: r.workspaceId, p_decision: r.decision, p_note: r.note })
  if (error) return { error: "Couldn't save. Please try again." }
  updateTag(profileTag(r.handle))
  revalidatePath("/admin")
  return {}
}
