import "server-only"
import { after } from "next/server"
import type { CurrentUser } from "@/lib/dal"
import { emailConfigured, sendEmail, TEAM_EMAIL } from "@/lib/email"
import { emailHtml } from "@/lib/email-html"
import { env } from "@/lib/env"
import { newcomerUpdate, slackMessage, summaryUpdate, type Summary, type TeamUpdate } from "@/lib/team-updates"
import { createServiceClient } from "@/lib/supabase/server"

type Admin = ReturnType<typeof createServiceClient>
/** `key` names the thing that happened, so it's only ever sent once. */
type Update = TeamUpdate & { key: string; wsId?: string; email?: boolean }

/** Kept for good, unlike what coaches are sent (forgetOldNotices in lib/notify.ts). */
export const TEAM_KEY = "team:"
/** More sign-ups than this in an hour is someone playing about, and the morning message still counts them. */
const MOST_AN_HOUR = 40

/** Tells us something, in Slack and for some things by email. Runs once the page has been answered, and never gets in its way. */
export function tellTeam(work: Update | ((db: Admin) => Promise<Update | null>)) {
  if (!env.supabaseSecretKey) return
  after(async () => {
    try {
      const db = createServiceClient()
      const update = typeof work === "function" ? await work(db) : work
      if (update) await send(db, update)
    } catch (e) {
      console.error("team", e instanceof Error ? e.message : e)
    }
  })
}

async function send(db: Admin, { key, wsId, email, ...update }: Update) {
  const slack = process.env.SLACK_WEBHOOK_URL
  if (!slack && !(email && emailConfigured())) return
  const { count } = await db.from("notifications_sent").select("key", { count: "exact", head: true })
    .like("key", `${TEAM_KEY}%`).gte("sent_at", new Date(Date.now() - 3600_000).toISOString())
  if ((count ?? 0) >= MOST_AN_HOUR) return
  const { error } = await db.from("notifications_sent").insert({ key: `${TEAM_KEY}${key}`.slice(0, 200), workspace_id: wsId ?? null })
  if (error) { if (error.code !== "23505") throw new Error(error.message); return } // already told

  const results = await Promise.allSettled([
    slack ? toSlack(slack, update) : null,
    email && emailConfigured() ? toInbox(update, key) : null,
  ])
  for (const r of results) if (r.status === "rejected") console.error("team", r.reason instanceof Error ? r.reason.message : r.reason)
}

async function toSlack(url: string, update: TeamUpdate) {
  const res = await fetch(url, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(slackMessage(update, env.siteUrl)), signal: AbortSignal.timeout(10_000),
  })
  // Never the address: whoever has it can post to the channel.
  if (!res.ok) throw new Error(`Slack ${res.status} ${(await res.text().catch(() => "")).slice(0, 100)}`)
}

async function toInbox({ title, body, path, button }: TeamUpdate, key: string) {
  const url = `${env.siteUrl}${path}`
  await sendEmail({
    to: TEAM_EMAIL, subject: title, key: `${TEAM_KEY}${key}`,
    text: `${body || title}\n\n${button}: ${url}`,
    html: emailHtml({ siteUrl: env.siteUrl, title, body, url, button, footer: "You’re getting this because you run Practice." }),
  })
}

/** Someone's signed in and has no practice yet: they've just joined the waitlist, or been let in and come to set up. */
export function tellNewcomer(user: CurrentUser, access: boolean) {
  tellTeam(async (db) => {
    const email = user.email?.toLowerCase()
    if (!email) return null
    if (!access) {
      // Only when they've just joined, not each time someone who's waiting looks again.
      const { data } = await db.auth.admin.getUserById(user.id)
      if (!data.user || Date.now() - new Date(data.user.created_at).getTime() > 2 * 86_400_000) return null
    }
    const { data: w } = await db.from("waitlist").select("source").eq("email", email).maybeSingle()
    return { ...newcomerUpdate({ name: user.name, email, access, invited: w?.source === "invite" }), key: `${access ? "in" : "joined"}:${user.id}`, email: true }
  })
}

/** Each morning, from the daily job. */
export async function sendSummary() {
  const db = createServiceClient()
  if (!process.env.SLACK_WEBHOOK_URL) return
  const { data, error } = await db.rpc("team_summary")
  if (error) throw new Error(error.message)
  const s = data as Summary
  await send(db, { ...summaryUpdate(s), key: `summary:${s.day}` })
}

const seen = new Set<string>()
/** Notes that a coach used Practice today. Once a day each, as far as this server remembers; the database ignores the rest. */
export function markActive(userId: string) {
  const key = `${userId}:${new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date())}`
  if (!env.supabaseSecretKey || seen.has(key)) return
  if (seen.size > 5000) seen.clear()
  seen.add(key)
  after(async () => {
    const { error } = await createServiceClient().from("daily_activity").upsert({ user_id: userId }, { onConflict: "user_id,day", ignoreDuplicates: true })
    if (error) { seen.delete(key); console.error("markActive", error.message) }
  })
}
