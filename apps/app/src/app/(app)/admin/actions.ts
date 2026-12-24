"use server"

import { revalidatePath, updateTag } from "next/cache"
import { after } from "next/server"
import { z } from "zod"
import { isPlatformAdmin } from "@/lib/data/admin"
import { profileTag } from "@/lib/data/public-profile"
import { syncSeats } from "@/lib/practice-billing"
import { createClient } from "@/lib/supabase/server"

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

/** Let an address in, adding it to the waitlist if it isn't there. */
export async function invite(email: string) {
  return run("admin_invite", email)
}

/** Take an invite back. An account that already exists keeps working. */
export async function uninvite(email: string) {
  return run("admin_uninvite", email)
}

/** Take an address off the waitlist. */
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
