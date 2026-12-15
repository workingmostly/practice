"use server"

import { revalidatePath, updateTag } from "next/cache"
import { profileTag } from "@/lib/data/public-profile"
import { z } from "zod"
import { getScope, type CurrentWorkspace } from "@/lib/dal"

const refresh = (ws: CurrentWorkspace) => {
  updateTag(profileTag(ws.handle))
  revalidatePath("/", "layout")
}

const url = z.url({ protocol: /^https?$/, error: "Links should start with https://" })

const Profile = z.object({
  name: z.string().trim().min(1, "Add your practice name.").max(80),
  headline: z.string().trim().max(140).nullable(),
  bio: z.string().trim().max(4000).nullable(),
  location: z.string().trim().max(120).nullable(),
  specialisms: z.array(z.string().trim().min(1).max(40)).max(12),
  links: z.array(z.object({ label: z.string().trim().min(1, "Give each link a label.").max(40), url })).max(8),
  booking_url: url.nullable(),
  logo_url: url.nullable(),
})

export type ProfileInput = z.input<typeof Profile>

export async function saveProfile(input: ProfileInput): Promise<{ error?: string }> {
  const parsed = Profile.safeParse(input)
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

const Service = z.object({
  name: z.string().trim().min(1, "Give each service a name.").max(120),
  description: z.string().trim().max(500).nullable(),
  price_pence: z.number().int().min(0).max(10_000_000),
  billing_interval: z.enum(["one_off", "week", "four_weeks", "month"]),
  published: z.boolean(),
})

export type ServiceInput = z.input<typeof Service> & { id?: string }

/** Saves the list of services in order. Removed ones are deleted. */
export async function saveServices(list: ServiceInput[]): Promise<{ error?: string }> {
  const parsed = z.array(Service.extend({ id: z.uuid().optional() })).max(20).safeParse(list)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { supabase, wsId, workspace } = await getScope()
  const keep = parsed.data.filter((s) => s.id).map((s) => s.id!)
  const del = supabase.from("services").delete().eq("workspace_id", wsId)
  const { error: delError } = keep.length ? await del.not("id", "in", `(${keep.join(",")})`) : await del
  if (delError) return { error: "Couldn't save the services." }
  for (const [position, s] of parsed.data.entries()) {
    const row = { ...s, position, workspace_id: wsId }
    const { error } = s.id
      ? await supabase.from("services").update(row).eq("id", s.id).eq("workspace_id", wsId)
      : await supabase.from("services").insert(row)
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
  if (file.size > 2 * 1024 * 1024) return { error: "Images can be up to 2 MB." }
  const { supabase, wsId } = await getScope()
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg"
  const path = `${wsId}/logo-${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from("public-images").upload(path, file, { contentType: file.type, cacheControl: "31536000" })
  if (error) return { error: "Couldn't upload the image." }
  return { url: supabase.storage.from("public-images").getPublicUrl(path).data.publicUrl }
}
