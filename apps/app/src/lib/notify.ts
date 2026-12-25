import "server-only"
import { after } from "next/server"
import { sendNotification, WebPushError } from "web-push"
import { emailConfigured, sendEmail } from "@/lib/email"
import { env } from "@/lib/env"
import { isPushAddress, noticeEmail, toSettings, type Kind, type Notice } from "@/lib/notifications"
import { createServiceClient } from "@/lib/supabase/server"

type Admin = ReturnType<typeof createServiceClient>
/** `key` names the thing that happened, so being told about it twice doesn't tell them twice. */
type Told = Notice & { wsId: string; kind: Kind; key: string }

/** Enough for any real practice. Past it, someone's flooding their enquiry form. */
const MOST_AN_HOUR = 30

export const pushConfigured = () => Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY)

/**
 * Tells a practice's owner something happened, by email and on their devices, as they've chosen. It
 * runs once the page has been answered, and never gets in the way of what set it off.
 */
export function tell(work: Told | ((db: Admin) => Promise<Told | null | undefined>)) {
  if (!env.supabaseSecretKey) return
  after(async () => {
    try {
      const db = createServiceClient()
      const told = typeof work === "function" ? await work(db) : work
      if (told) await send(db, told)
    } catch (e) {
      console.error("notify", e instanceof Error ? e.message : e)
    }
  })
}

async function send(db: Admin, { wsId, kind, key, ...notice }: Told) {
  const hourAgo = new Date(Date.now() - 3600_000).toISOString()
  const { count } = await db.from("notifications_sent").select("key", { count: "exact", head: true }).eq("workspace_id", wsId).gte("sent_at", hourAgo)
  if ((count ?? 0) >= MOST_AN_HOUR) return
  const { error } = await db.from("notifications_sent").insert({ key: key.slice(0, 200), workspace_id: wsId })
  if (error) { if (error.code !== "23505") throw new Error(error.message); return } // already told

  const { data: owners } = await db.from("workspace_members").select("user_id").eq("workspace_id", wsId).eq("role", "owner")
  await Promise.all((owners ?? []).map(async ({ user_id }) => {
    const { data: row } = await db.from("notification_settings").select("email, push").eq("user_id", user_id).maybeSingle()
    const settings = toSettings(row)
    const results = await Promise.allSettled([
      settings.email.includes(kind) ? emailUser(db, user_id, notice, key) : null,
      settings.push.includes(kind) ? pushToUser(db, user_id, notice) : null,
    ])
    for (const r of results) if (r.status === "rejected") console.error("notify", r.reason instanceof Error ? r.reason.message : r.reason)
  }))
}

async function emailUser(db: Admin, userId: string, notice: Notice, key: string) {
  if (!emailConfigured()) return
  const { data } = await db.auth.admin.getUserById(userId)
  if (data.user?.email) await sendEmail({ to: data.user.email, ...noticeEmail(notice, env.siteUrl), key: `${key}:${userId}` })
}

/** To every browser and phone they've turned notifications on in, or just one. Ones that have since gone are forgotten. */
export async function pushToUser(db: Admin, userId: string, notice: Notice, only?: string) {
  if (!pushConfigured()) return
  const { data } = await db.from("push_devices").select("id, endpoint, p256dh, auth").eq("user_id", userId)
  await Promise.all((data ?? []).filter((d) => isPushAddress(d.endpoint) && (!only || d.endpoint === only)).map(async (d) => {
    try {
      await sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify(notice), {
        TTL: 86_400, timeout: 10_000,
        vapidDetails: { subject: "https://www.ourpractice.co", publicKey: process.env.VAPID_PUBLIC_KEY!, privateKey: process.env.VAPID_PRIVATE_KEY! },
      })
    } catch (e) {
      if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) await db.from("push_devices").delete().eq("id", d.id)
      else console.error("push", e instanceof WebPushError ? e.statusCode : e instanceof Error ? e.message : e)
    }
  }))
}

/** Whether they've turned notifications on anywhere. */
export async function hasDevices(userId: string): Promise<boolean> {
  if (!pushConfigured()) return false
  const { count } = await createServiceClient().from("push_devices").select("id", { count: "exact", head: true }).eq("user_id", userId)
  return Boolean(count)
}

/** Daily: what was sent only matters while it could be sent again. */
export async function forgetOldNotices() {
  await createServiceClient().from("notifications_sent").delete().not("key", "like", "team:%").lt("sent_at", new Date(Date.now() - 60 * 86_400_000).toISOString())
}
