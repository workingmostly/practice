import { getUser } from "@/lib/dal"
import { KINDS, toSettings, type Kind } from "@/lib/notifications"
import { bodyOf, check, forPhone, unknownChange } from "@/lib/phone"
import { saveNotifications } from "@/app/(app)/settings/notification-actions"
import { createClient } from "@/lib/supabase/server"

async function settings() {
  const [user, supabase] = await Promise.all([getUser(), createClient()])
  const { data, error } = await supabase.from("notification_settings").select("email, push").eq("user_id", user.id).maybeSingle()
  if (error) throw error
  return toSettings(data)
}

/** What a coach can be told about on their devices, and what they've chosen. The words come from here, so a new kind shows up in old versions of the app. */
export const GET = forPhone(async () => {
  const { push } = await settings()
  return { kinds: KINDS.map((k) => ({ id: k.value, label: k.label, detail: k.detail })), on: push }
})

/** `on` is everything they want. It's the same choice as the Device column on the web. */
export const PATCH = forPhone(async (req) => {
  const { on } = await bodyOf(req)
  if (!Array.isArray(on)) throw unknownChange()
  check(await saveNotifications({ email: (await settings()).email, push: KINDS.map((k) => k.value).filter((k): k is Kind => on.includes(k)) }))
})
