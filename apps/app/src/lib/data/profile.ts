import "server-only"
import { getScope } from "@/lib/dal"
import type { IntakeFormInput } from "@/app/(app)/profile/actions"
import type { FormField } from "@/lib/profile"

export async function getProfileEditor() {
  const { supabase, wsId, workspace } = await getScope()
  const [{ data: services }, { data: form }] = await Promise.all([
    supabase.from("services").select("id, name, description, price_pence, billing_interval, published").eq("workspace_id", wsId).order("position"),
    supabase.from("intake_forms").select("title, intro, fields, success_message, published").eq("workspace_id", wsId).maybeSingle(),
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
  }
}
