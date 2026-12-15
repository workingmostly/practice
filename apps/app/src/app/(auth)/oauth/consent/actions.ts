"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

/**
 * The coach's answer on the "Connect Claude to Practice?" page. Supabase records it and gives
 * back the address to send them to: the AI app, with either a sign-in code or "access denied".
 */
export async function decide(formData: FormData) {
  const id = String(formData.get("authorization_id") ?? "")
  const approve = formData.get("decision") === "approve"
  if (!id) redirect("/home")

  const supabase = await createClient()
  const { data, error } = approve
    ? await supabase.auth.oauth.approveAuthorization(id, { skipBrowserRedirect: true })
    : await supabase.auth.oauth.denyAuthorization(id, { skipBrowserRedirect: true })
  if (error || !data?.redirect_url) redirect(`/oauth/consent?authorization_id=${encodeURIComponent(id)}&error=1`)
  redirect(data.redirect_url)
}
