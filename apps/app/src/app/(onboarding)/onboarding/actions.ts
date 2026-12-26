"use server"

import { revalidatePath } from "next/cache"
import { uploadImage } from "@/app/(app)/profile/actions"
import { getScope } from "@/lib/dal"
import { handleProblem, spareHandles } from "@/lib/handle"
import { KNOWN_APPS } from "@/lib/clients"
import { isOffer } from "@/lib/offers"
import { createClient } from "@/lib/supabase/server"
import { tellTeam } from "@/lib/team"

/** ok is null when it couldn't be checked just now, which isn't the same as taken: creating the practice checks again. */
export type HandleCheck = { ok: boolean | null; message: string | null; suggestion?: string }

export async function checkHandle(handle: string): Promise<HandleCheck> {
  const problem = handleProblem(handle)
  if (problem) return { ok: false, message: problem }
  const supabase = await createClient()
  const free = async (h: string) => {
    const { data, error } = await supabase.rpc("handle_available", { p_handle: h })
    if (error) console.error("handle_available", error.message)
    return error ? null : Boolean(data)
  }
  const wanted = await free(handle)
  if (wanted !== false) return { ok: wanted, message: null }
  for (const h of spareHandles(handle)) if (await free(h)) return { ok: false, message: "That address is taken.", suggestion: h }
  return { ok: false, message: "That address is taken. Try another." }
}

/** The first step: creates the practice, with the coach's photo and time zone. */
export async function createPractice(form: FormData): Promise<{ error?: string }> {
  const name = String(form.get("name") ?? "").trim().slice(0, 80)
  const handle = String(form.get("handle") ?? "").trim().toLowerCase()
  const fullName = String(form.get("full_name") ?? "").trim().slice(0, 120)
  if (!name) return { error: "Add your practice name." }
  const problem = handleProblem(handle)
  if (problem) return { error: problem }

  const supabase = await createClient()
  const { data: id, error } = await supabase.rpc("create_workspace", { p_name: name, p_handle: handle })
  if (error?.code === "PT403") return { error: "You’re still on the waitlist. We’ll email you when it’s your turn." }
  if (error || !id) return { error: error?.code === "23505" ? "That address is taken. Try another." : "Something went wrong. Please try again." }

  tellTeam({ key: `practice:${id}`, wsId: id, title: `${fullName || name} set up their practice`, body: fullName ? name : "", path: "/admin", button: "Open Admin" })

  // The practice exists now, so nothing below may stop them: all of it can be changed in Settings.
  try {
    const patch: { timezone?: string; logo_url?: string } = {}
    const tz = String(form.get("timezone") ?? "")
    if (Intl.supportedValuesOf("timeZone").includes(tz)) patch.timezone = tz
    if (form.get("file") instanceof File) {
      const { url } = await uploadImage(form)
      if (url) patch.logo_url = url
    }
    if (Object.keys(patch).length) await supabase.from("workspaces").update(patch).eq("id", id)
    // Signing in with an email doesn't tell us their name; Google does.
    if (fullName) {
      const { data } = await supabase.auth.updateUser({ data: { full_name: fullName } })
      if (data.user) {
        await supabase.from("profiles").update({ full_name: fullName }).eq("id", data.user.id)
        await supabase.auth.refreshSession()
      }
    }
  } catch (e) {
    console.error("createPractice extras", e instanceof Error ? e.message : e)
  }
  revalidatePath("/", "layout")
  return {}
}

export async function saveOffers(value: string[]): Promise<{ error?: string }> {
  const coaches = [...new Set(value)].filter(isOffer)
  return coaches.length ? save({ coaches }) : { error: "Tick at least one thing you coach." }
}

export async function saveApps(apps: string[]): Promise<{ error?: string }> {
  return save({ apps: [...new Set(apps)].filter((a) => KNOWN_APPS.has(a)) })
}

async function save(patch: { coaches?: string[]; apps?: string[] }): Promise<{ error?: string }> {
  const { supabase, wsId, workspace } = await getScope()
  if (workspace.role !== "owner") return { error: "Only the practice owner can change this." }
  const { error } = await supabase.from("workspaces").update(patch).eq("id", wsId)
  if (error) return { error: "Couldn't save that. Please try again." }
  revalidatePath("/", "layout")
  return {}
}
