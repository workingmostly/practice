import "server-only"
import { cache } from "react"
import { notFound } from "next/navigation"
import { getUser } from "@/lib/dal"
import { createClient } from "@/lib/supabase/server"

/** Whether the signed-in account is one of Practice's own admins. The database decides. */
export const isPlatformAdmin = cache(async () => {
  await getUser()
  const supabase = await createClient()
  const { data } = await supabase.rpc("is_platform_admin")
  return data === true
})

export type WaitlistEntry = { email: string; name: string | null; source: string; joinedAt: string; invitedAt: string | null; signedUpAt: string | null }
export type Account = {
  id: string; email: string | null; name: string | null; practice: string | null; handle: string | null
  workspaceId: string | null; activeClients: number; extraSeats: number; /** Null when they aren't paying. */ paidSeats: number | null
  /** Has the thank-you badge. */ founder: boolean; /** Has every client and everything in Pro, free for good. */ unlimited: boolean
  clients: number; signedUpAt: string; lastSignInAt: string | null
}

/** Everything on the Admin page. Anyone who isn't an admin gets a plain 404. */
export async function getAdmin() {
  if (!(await isPlatformAdmin())) notFound()
  const supabase = await createClient()
  const [waitlist, accounts] = await Promise.all([supabase.rpc("admin_waitlist"), supabase.rpc("admin_accounts")])
  if (waitlist.error) throw waitlist.error
  if (accounts.error) throw accounts.error
  const weekAgo = Date.now() - 7 * 86_400_000
  // Until they've set up a practice, someone is on the waitlist rather than an account.
  const coaches = accounts.data.filter((a) => a.workspace_id)
  return {
    activeThisWeek: coaches.filter((a) => a.last_sign_in_at && new Date(a.last_sign_in_at).getTime() > weekAgo).length,
    waitlist: waitlist.data.filter((w) => !w.has_practice).map((w): WaitlistEntry => ({
      email: w.email, name: w.name, source: w.source, joinedAt: w.joined_at, invitedAt: w.invited_at, signedUpAt: w.signed_up_at,
    })),
    accounts: coaches.map((a): Account => ({
      id: a.user_id, email: a.email, name: a.name, practice: a.practice, handle: a.handle,
      workspaceId: a.workspace_id, activeClients: Number(a.active_clients), extraSeats: a.extra_seats ?? 0, paidSeats: a.paid_seats,
      founder: Boolean(a.founder), unlimited: Boolean(a.unlimited),
      clients: Number(a.clients), signedUpAt: a.signed_up_at, lastSignInAt: a.last_sign_in_at,
    })),
  }
}

export type QualificationReview = {
  id: string; practice: string; handle: string; title: string; awardingBody: string; year: number | null
  certificateNumber: string | null; registerUrl: string | null; certificatePath: string | null; status: string
  requestedAt: string | null; verifiedMethod: string | null; reviewedAt: string | null; reviewer: string | null; note: string | null
}

/** Qualifications waiting for a check, then recent decisions. Admins only. */
export async function getQualificationReviews(): Promise<QualificationReview[]> {
  if (!(await isPlatformAdmin())) notFound()
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("admin_qualifications")
  if (error) throw error
  return data.map((q) => ({
    id: q.id, practice: q.practice, handle: q.handle, title: q.title, awardingBody: q.awarding_body, year: q.year,
    certificateNumber: q.certificate_number, registerUrl: q.register_url, certificatePath: q.certificate_path, status: q.status,
    requestedAt: q.requested_at, verifiedMethod: q.verified_method, reviewedAt: q.reviewed_at, reviewer: q.reviewer, note: q.review_note,
  }))
}

export type IdentityReview = {
  workspaceId: string; practice: string; handle: string; ownerName: string | null; ownerEmail: string | null; joinedAt: string
  evidence: string | null; verifiedQualifications: number; links: { label: string; url: string }[]; status: string
  requestedAt: string | null; reviewedAt: string | null; reviewer: string | null; note: string | null
}

/** Practices asking to be verified as real, oldest first, then recent decisions. Admins only. */
export async function getIdentityReviews(): Promise<IdentityReview[]> {
  if (!(await isPlatformAdmin())) notFound()
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("admin_identity_checks")
  if (error) throw error
  return data.map((c) => ({
    workspaceId: c.workspace_id, practice: c.practice, handle: c.handle, ownerName: c.owner_name, ownerEmail: c.owner_email, joinedAt: c.joined_at,
    evidence: c.evidence, verifiedQualifications: c.verified_qualifications, links: Array.isArray(c.links) ? (c.links as IdentityReview["links"]) : [],
    status: c.status, requestedAt: c.requested_at, reviewedAt: c.reviewed_at, reviewer: c.reviewer, note: c.review_note,
  }))
}

export type FeedbackItem = { id: string; userId: string; kind: "feedback" | "support"; message: string; page: string | null; createdAt: string }

/** What coaches have sent from Support and Feedback, newest first. Admins only. */
export async function getFeedback(): Promise<FeedbackItem[]> {
  if (!(await isPlatformAdmin())) notFound()
  const supabase = await createClient()
  const { data, error } = await supabase.from("feedback").select("id, user_id, kind, message, page, created_at").order("created_at", { ascending: false }).limit(200)
  if (error) throw error
  return data.map((f) => ({ id: f.id, userId: f.user_id, kind: f.kind === "support" ? "support" : "feedback", message: f.message, page: f.page, createdAt: f.created_at }))
}
