"use server"

import { z } from "zod"
import { getUser } from "@/lib/dal"
import { isPushAddress, KINDS, type Settings } from "@/lib/notifications"
import { pushToUser } from "@/lib/notify"
import { createClient, createServiceClient } from "@/lib/supabase/server"

const Kinds = z.array(z.enum(KINDS.map((k) => k.value))).max(KINDS.length)
const Choices = z.object({ email: Kinds, push: Kinds })

export async function saveNotifications(input: Settings): Promise<{ error?: string }> {
  const parsed = Choices.safeParse(input)
  if (!parsed.success) return { error: "Something went wrong. Please try again." }
  const [user, supabase] = await Promise.all([getUser(), createClient()])
  const { error } = await supabase.from("notification_settings").upsert({ user_id: user.id, ...parsed.data }, { onConflict: "user_id" })
  return error ? { error: "Couldn't save that. Please try again." } : {}
}

const Device = z.object({
  endpoint: z.string().max(1000).refine(isPushAddress),
  keys: z.object({ p256dh: z.string().min(40).max(200), auth: z.string().min(10).max(100) }),
})
const MOST_DEVICES = 10

/** Turns notifications on in this browser, and sends one to show they work, unless it’s only being put back. */
export async function addDevice(input: unknown, quiet = false): Promise<{ error?: string }> {
  const parsed = Device.safeParse(input)
  if (!parsed.success) return { error: "This browser's notifications aren't supported yet. Try Chrome, Safari, Edge or Firefox." }
  const user = await getUser()
  const { endpoint, keys } = parsed.data
  const db = createServiceClient()
  // A browser belongs to whoever turned it on last, so it never shows someone else's.
  const { error } = await db.from("push_devices").upsert({ user_id: user.id, endpoint, ...keys }, { onConflict: "endpoint" })
  if (error) return { error: "Couldn't turn notifications on. Please try again." }
  const { data } = await db.from("push_devices").select("id").eq("user_id", user.id).order("created_at", { ascending: false })
  const old = (data ?? []).slice(MOST_DEVICES).map((d) => d.id)
  if (old.length) await db.from("push_devices").delete().in("id", old)
  if (!quiet) await pushToUser(db, user.id, { title: "Notifications are on", body: "This is what they’ll look like.", path: "/settings?tab=notifications" }, endpoint)
  return {}
}

/** Whether this browser is still one of theirs: someone else may have signed in here since. */
export async function hasDevice(endpoint: string): Promise<boolean> {
  const user = await getUser()
  const { data } = await createServiceClient().from("push_devices").select("id").eq("user_id", user.id).eq("endpoint", String(endpoint).slice(0, 1000)).maybeSingle()
  return Boolean(data)
}

export async function removeDevice(endpoint: string): Promise<void> {
  const user = await getUser()
  await createServiceClient().from("push_devices").delete().eq("user_id", user.id).eq("endpoint", String(endpoint).slice(0, 1000))
}
