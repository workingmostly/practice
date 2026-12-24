import { getUser } from "@/lib/dal"
import { toSettings } from "@/lib/notifications"
import { pushConfigured } from "@/lib/notify"
import { createClient } from "@/lib/supabase/server"
import { NotifyPrompt } from "./notify-prompt"

/** Asks about notifications, unless they've said they don't want any on their devices. */
export async function NotifyPromptServer() {
  if (!pushConfigured()) return null
  const [user, supabase] = await Promise.all([getUser(), createClient()])
  const { data } = await supabase.from("notification_settings").select("email, push").eq("user_id", user.id).maybeSingle()
  if (!toSettings(data).push.length) return null
  return <NotifyPrompt publicKey={process.env.VAPID_PUBLIC_KEY!} userId={user.id} />
}
