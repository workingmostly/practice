import "server-only"
import { getScope } from "@/lib/dal"
import type { IntakeFormInput } from "@/app/(app)/profile/actions"
import type { FormField } from "@/lib/profile"

export async function getProfileEditor() {
  const { supabase, wsId, workspace } = await getScope()
  const [{ data: services }, { data: form }, qualifications, { data: identity }] = await Promise.all([
    supabase.from("services").select("id, name, description, price_pence, billing_interval, published").eq("workspace_id", wsId).order("position"),
    supabase.from("intake_forms").select("title, intro, fields, success_message, published").eq("workspace_id", wsId).maybeSingle(),
    listQualifications(),
    supabase.from("identity_checks").select("status, evidence, requested_at, checked_name, reviewed_at, review_note").eq("workspace_id", wsId).maybeSingle(),
  ])
  const intake: IntakeFormInput = {
    title: form?.title ?? "Work with me",
    intro: form?.intro ?? null,
    success_message: form?.success_message ?? "Thanks, I'll be in touch soon.",
    published: form?.published ?? true,
    fields: (form?.fields as FormField[] | undefined) ?? [
      { id: "name", label: "Your name", type: "short", required: true },
      { id: "email", label: "Email", type: "email", required: true },
    ],
  }
  return {
    workspace,
    services: (services ?? []).map((s) => ({ ...s, billing_interval: s.billing_interval as "one_off" | "week" | "four_weeks" | "month" })),
    intake,
    qualifications,
    identity: toIdentity(identity, workspace.name),
  }
}

export type IdentityCheck = {
  status: "unverified" | "pending" | "verified" | "rejected"
  evidence: string | null
  requestedAt: string | null
  reviewedAt: string | null
  note: string | null
}

/** Where the practice is in being checked. A tick for an old practice name counts as none. */
function toIdentity(
  row: { status: string; evidence: string | null; requested_at: string | null; checked_name: string | null; reviewed_at: string | null; review_note: string | null } | null,
  name: string,
): IdentityCheck {
  if (!row || (row.status === "verified" && row.checked_name !== name)) return { status: "unverified", evidence: row?.evidence ?? null, requestedAt: null, reviewedAt: null, note: null }
  return { status: row.status as IdentityCheck["status"], evidence: row.evidence, requestedAt: row.requested_at, reviewedAt: row.reviewed_at, note: row.review_note }
}

/** When Practice verified this practice, or null if it hasn't. */
export async function getVerifiedAt() {
  const { supabase, wsId, workspace } = await getScope()
  const { data } = await supabase.from("identity_checks").select("status, evidence, requested_at, checked_name, reviewed_at, review_note").eq("workspace_id", wsId).maybeSingle()
  const identity = toIdentity(data, workspace.name)
  return identity.status === "verified" ? identity.reviewedAt : null
}

const QUALIFICATION_COLUMNS = "id, title, awarding_body, year, certificate_number, register_url, certificate_path, published, status, requested_at, verified_method, reviewed_at, review_note" as const

/** The practice's qualifications in order, with where each is in being verified. */
export async function listQualifications() {
  const { supabase, wsId } = await getScope()
  const { data } = await supabase.from("qualifications").select(QUALIFICATION_COLUMNS).eq("workspace_id", wsId).order("position")
  return data ?? []
}

export type SavedQualification = Awaited<ReturnType<typeof listQualifications>>[number]
