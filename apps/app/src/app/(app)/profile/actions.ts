"use server"

import { revalidatePath, revalidateTag, updateTag } from "next/cache"
import { profileTag } from "@/lib/data/public-profile"
import { z } from "zod"
import { getScope, type CurrentWorkspace } from "@/lib/dal"
import { handleProblem } from "@/lib/handle"
import { listQualifications } from "@/lib/data/profile"
import { APPEARANCES, BACKGROUNDS, PAGE_PATTERNS, BUTTON_FILLS, BUTTON_SHAPES, FONTS } from "@/lib/profile-theme"
import { PHONE, WHATSAPP } from "@/lib/profile"

const refresh = (ws: CurrentWorkspace) => {
  // The same as updateTag, which only works from the website: the iPhone app saves through these too.
  revalidateTag(profileTag(ws.handle), { expire: 0 })
  revalidatePath("/", "layout")
}

const url = z.url({ protocol: /^https?$/, error: "Links should start with https://" })

const Profile = z.object({
  name: z.string().trim().min(1, "Add your practice name.").max(80),
  headline: z.string().trim().max(140).nullable(),
  bio: z.string().trim().max(4000).nullable(),
  location: z.string().trim().max(120).nullable(),
  offers_online: z.boolean(),
  accepting_clients: z.boolean(),
  specialisms: z.array(z.string().trim().min(1).max(40)).max(12),
  links: z.array(z.object({ label: z.string().trim().min(1, "Give each link a label.").max(40), url })).max(8),
  socials: z.object({
    instagram: z.string().trim().regex(/^[A-Za-z0-9._]{1,30}$/, "That doesn't look like an Instagram username.").optional(),
    youtube: z.url({ protocol: /^https$/, hostname: /^((www|m)\.)?(youtube\.com|youtu\.be)$/, error: "Use your YouTube channel address, like youtube.com/@yourname." }).max(300).optional(),
    email: z.email("That doesn't look like an email address.").max(200).optional(),
    phone: z.string().trim().regex(PHONE, "That doesn't look like a phone number.").refine((p) => p.replace(/\D/g, "").length >= 6, "That doesn't look like a phone number.").optional(),
    whatsapp: z.string().trim().regex(WHATSAPP, "Give your WhatsApp number with its country code, like +44 7700 900123.").optional(),
  }),
  booking_url: url.nullable(),
  logo_url: url.nullable(),
  profile_appearance: z.enum(APPEARANCES),
  profile_accent: z.string().trim().toLowerCase().regex(/^#[0-9a-f]{6}$/, "Pick an accent colour like #2f6b4f."),
  profile_background: z.enum(BACKGROUNDS),
  profile_button_shape: z.enum(BUTTON_SHAPES),
  profile_button_fill: z.enum(BUTTON_FILLS),
  profile_font: z.enum(FONTS),
  profile_cover_url: z.url({ protocol: /^https$/ }).max(500).nullable(),
  profile_page_color: z.string().regex(/^#[0-9a-f]{6}$/).nullable(),
  profile_page_pattern: z.enum(PAGE_PATTERNS),
  profile_powered_by: z.boolean(),
})

export type ProfileInput = z.input<typeof Profile>

export async function saveProfile(input: ProfileInput): Promise<{ error?: string }> {
  return store(Profile.safeParse(input))
}

/** Some of the profile, leaving the rest as it is. */
export async function saveProfilePart(input: Partial<ProfileInput>): Promise<{ error?: string }> {
  return store(Profile.partial().safeParse(input))
}

async function store(parsed: z.ZodSafeParseResult<Partial<z.output<typeof Profile>>>): Promise<{ error?: string }> {
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { supabase, wsId, workspace } = await getScope()
  const { error } = await supabase.from("workspaces").update(parsed.data).eq("id", wsId)
  if (error) return { error: "Couldn't save your profile. Only the owner can change it." }
  refresh(workspace)
  return {}
}

export async function setPublished(published: boolean): Promise<{ error?: string }> {
  const { supabase, wsId, workspace } = await getScope()
  const { error } = await supabase.from("workspaces").update({ profile_published: published }).eq("id", wsId)
  if (error) return { error: "Couldn't change that. Only the owner can publish." }
  refresh(workspace)
  return {}
}

/**
 * Which of the practice's services (set up in Billing) the profile shows. Their prices and
 * descriptions are edited in Billing; here they're only switched on or off.
 */
export async function setProfileServices(ids: string[]): Promise<{ error?: string }> {
  const parsed = z.array(z.uuid()).max(20).safeParse(ids)
  if (!parsed.success) return { error: "Couldn't save the services." }
  const { supabase, wsId, workspace } = await getScope()
  const shown = parsed.data
  const off = supabase.from("services").update({ published: false }).eq("workspace_id", wsId)
  const { error: offError } = shown.length ? await off.not("id", "in", `(${shown.join(",")})`) : await off
  if (offError) return { error: "Couldn't save the services." }
  if (shown.length) {
    const { error } = await supabase.from("services").update({ published: true }).eq("workspace_id", wsId).in("id", shown)
    if (error) return { error: "Couldn't save the services." }
  }
  refresh(workspace)
  return {}
}

const FIELD_TYPES = ["short", "long", "email", "phone", "select"] as const

const IntakeForm = z.object({
  title: z.string().trim().min(1, "Give the form a title.").max(120),
  intro: z.string().trim().max(1000).nullable(),
  success_message: z.string().trim().min(1, "Add a thank-you message.").max(500),
  published: z.boolean(),
  fields: z.array(z.object({
    id: z.string().regex(/^[a-z0-9_]{1,40}$/),
    label: z.string().trim().min(1, "Every question needs a label.").max(200),
    type: z.enum(FIELD_TYPES),
    required: z.boolean(),
    options: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
  })).min(1).max(20),
})

export type IntakeFormInput = z.input<typeof IntakeForm>

export async function saveIntakeForm(input: IntakeFormInput): Promise<{ error?: string }> {
  const parsed = IntakeForm.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const f = parsed.data
  const ids = f.fields.map((x) => x.id)
  if (!ids.includes("name") || !ids.includes("email")) return { error: "The form must keep the name and email questions." }
  if (new Set(ids).size !== ids.length) return { error: "Two questions have the same id." }
  if (f.fields.some((x) => x.type === "select" && !x.options?.length)) return { error: "Choice questions need at least one option." }
  const { supabase, wsId, workspace } = await getScope()
  const { error } = await supabase.from("intake_forms").upsert({ ...f, workspace_id: wsId }, { onConflict: "workspace_id" })
  if (error) return { error: "Couldn't save the form." }
  refresh(workspace)
  return {}
}

/** Uploads a profile photo or logo and returns its public address. */
export async function uploadImage(form: FormData): Promise<{ url?: string; error?: string }> {
  const file = form.get("file")
  if (!(file instanceof File) || !file.size) return { error: "Choose an image." }
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return { error: "Use a PNG, JPEG or WebP image." }
  if (file.size > 2 * 1024 * 1024) return { error: "Images can be up to 2 MB." } // the bucket's own limit
  const kind = form.get("kind") === "cover" ? "cover" : "logo"
  const { supabase, wsId } = await getScope()
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg"
  const path = `${wsId}/${kind}-${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from("public-images").upload(path, file, { contentType: file.type, cacheControl: "31536000" })
  if (error) return { error: "Couldn't upload the image." }
  return { url: supabase.storage.from("public-images").getPublicUrl(path).data.publicUrl }
}

const Qualification = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(1, "Give each qualification a title.").max(120),
  awarding_body: z.string().trim().min(1, "Add who awarded each qualification.").max(120),
  year: z.number().int().min(1950, "Check the year.").max(new Date().getFullYear() + 1, "Check the year.").nullable(),
  certificate_number: z.string().trim().max(80).nullable(),
  register_url: z.url({ protocol: /^https$/, error: "Register links should start with https://" }).max(500).nullable(),
  certificate_path: z.string().max(300).nullable(),
  published: z.boolean(),
})

export type QualificationInput = z.input<typeof Qualification>


/**
 * Saves the list of qualifications in order and returns them as stored. Removed ones are deleted,
 * with their certificates. Verification is the database's business: a coach can't set it, and
 * changing what was checked sends a verified qualification back to unverified.
 */
export async function saveQualifications(list: QualificationInput[]) {
  const parsed = z.array(Qualification).max(20).safeParse(list)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { supabase, wsId, workspace } = await getScope()
  if (parsed.data.some((q) => q.certificate_path && !q.certificate_path.startsWith(`${wsId}/`))) return { error: "That certificate belongs to another practice." }

  const { data: before } = await supabase.from("qualifications").select("id, certificate_path").eq("workspace_id", wsId)
  const keep = new Set(parsed.data.filter((q) => q.id).map((q) => q.id!))
  const gone = (before ?? []).filter((q) => !keep.has(q.id))
  if (gone.length) {
    const { error } = await supabase.from("qualifications").delete().eq("workspace_id", wsId).in("id", gone.map((q) => q.id))
    if (error) return { error: "Couldn't save the qualifications." }
  }
  for (const [position, { id, ...q }] of parsed.data.entries()) {
    const row = { ...q, position, workspace_id: wsId }
    const { error } = id
      ? await supabase.from("qualifications").update(row).eq("id", id).eq("workspace_id", wsId)
      : await supabase.from("qualifications").insert(row)
    if (error) return { error: "Couldn't save the qualifications." }
  }
  // Certificates no longer used by any qualification: the removed ones and any that were replaced.
  const used = new Set(parsed.data.map((q) => q.certificate_path).filter(Boolean))
  const orphans = (before ?? []).map((q) => q.certificate_path).filter((p): p is string => Boolean(p) && !used.has(p))
  if (orphans.length) await supabase.storage.from("certificates").remove(orphans)

  refresh(workspace)
  return { list: await listQualifications() }
}

/** Ask Practice to check a saved qualification, or withdraw the request. */
export async function requestVerification(id: string, ask: boolean) {
  if (!z.uuid().safeParse(id).success) return { error: "Something went wrong." }
  const { supabase, wsId, workspace } = await getScope()
  const { data: q } = await supabase.from("qualifications").select("register_url, certificate_path, status").eq("id", id).eq("workspace_id", wsId).maybeSingle()
  if (!q) return { error: "Save the qualification first." }
  if (ask && !q.register_url && !q.certificate_path) return { error: "Add a register link or upload the certificate first, so Practice has something to check." }
  const { error } = await supabase.from("qualifications").update({ status: ask ? "pending" : "unverified" }).eq("id", id).eq("workspace_id", wsId)
  if (error) return { error: "Couldn't send that. Only the owner can change the profile." }
  refresh(workspace)
  return { list: await listQualifications() }
}

/** Uploads a certificate to the private bucket and returns where it's stored. Only the practice and Practice's admins can open it. */
export async function uploadCertificate(form: FormData): Promise<{ path?: string; error?: string }> {
  const file = form.get("file")
  if (!(file instanceof File) || !file.size) return { error: "Choose a file." }
  const ext = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }[file.type]
  if (!ext) return { error: "Use a PDF, PNG, JPEG or WebP." }
  if (file.size > 4 * 1024 * 1024) return { error: "Certificates can be up to 4 MB." }
  const { supabase, wsId } = await getScope()
  const path = `${wsId}/certificate-${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from("certificates").upload(path, file, { contentType: file.type })
  if (error) return { error: "Couldn't upload the certificate. Only the owner can add one." }
  return { path }
}

/** A short-lived link to open one of the practice's own certificates. */
export async function certificateLink(path: string): Promise<{ url?: string; error?: string }> {
  const { supabase, wsId } = await getScope()
  if (!path.startsWith(`${wsId}/`)) return { error: "Couldn't open that certificate." }
  const { data, error } = await supabase.storage.from("certificates").createSignedUrl(path, 120)
  if (error || !data) return { error: "Couldn't open that certificate." }
  return { url: data.signedUrl }
}

/** Changes the profile's address, ourpractice.co/<handle>. The old address stops working. */
export async function setHandle(input: string): Promise<{ error?: string; handle?: string }> {
  const handle = input.trim().toLowerCase()
  const { supabase, wsId, workspace } = await getScope()
  if (workspace.role !== "owner") return { error: "Only the owner can change your address." }
  if (handle === workspace.handle) return { handle }
  const problem = handleProblem(handle)
  if (problem) return { error: problem }
  const { data: free } = await supabase.rpc("handle_available", { p_handle: handle })
  if (!free) return { error: "That address is taken. Try another." }
  const { error } = await supabase.from("workspaces").update({ handle }).eq("id", wsId)
  if (error) return { error: error.code === "23505" ? "That address is taken. Try another." : "Couldn't change your address. Please try again." }
  updateTag(profileTag(workspace.handle))
  updateTag(profileTag(handle))
  revalidatePath("/", "layout")
  return { handle }
}

/** Asks Practice to check the practice is real, saying how we can (links, a register entry). */
export async function requestIdentityCheck(evidence: string): Promise<{ error?: string }> {
  const text = evidence.trim()
  if (!text) return { error: "Tell us how we can check it’s you." }
  if (text.length > 1000) return { error: "Keep it under 1,000 characters." }
  const { supabase, wsId, workspace } = await getScope()
  if (workspace.role !== "owner") return { error: "Only the owner can ask for this." }
  const { error } = await supabase.rpc("request_identity_check", { p_workspace: wsId, p_evidence: text })
  if (error) return { error: error.message.includes("already verified") ? "Your practice is already verified." : "Couldn't send that. Please try again." }
  revalidatePath("/profile")
  revalidatePath("/admin")
  return {}
}

/** Withdraws a request that hasn't been looked at yet. */
export async function withdrawIdentityCheck(): Promise<{ error?: string }> {
  const { supabase, wsId, workspace } = await getScope()
  if (workspace.role !== "owner") return { error: "Only the owner can do this." }
  const { error } = await supabase.rpc("withdraw_identity_check", { p_workspace: wsId })
  if (error) return { error: "Couldn't withdraw it. Please try again." }
  revalidatePath("/profile")
  revalidatePath("/admin")
  return {}
}
