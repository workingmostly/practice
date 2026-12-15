import "server-only"
import { cache } from "react"
import { notFound } from "next/navigation"
import { getUser } from "@/lib/dal"
import { createClient } from "@/lib/supabase/server"

/** Whether the signed-in account is one of Practice's own admins. The database decides. */
export const isPlatformAdmin = cache(async () => {
  await getUser()
  const supabase = await createClient()
  const { data } = await supabase.rpc("is_platform_admin")
  return data === true
})

export type WaitlistEntry = { email: string; source: string; joinedAt: string; invitedAt: string | null; signedUpAt: string | null }
export type Account = {
  id: string; email: string | null; name: string | null; practice: string | null; handle: string | null
  clients: number; signedUpAt: string; lastSignInAt: string | null
}

/** Everything on the Admin page. Anyone who isn't an admin gets a plain 404. */
export async function getAdmin() {
  if (!(await isPlatformAdmin())) notFound()
  const supabase = await createClient()
  const [waitlist, accounts] = await Promise.all([supabase.rpc("admin_waitlist"), supabase.rpc("admin_accounts")])
  if (waitlist.error) throw waitlist.error
  if (accounts.error) throw accounts.error
  const weekAgo = Date.now() - 7 * 86_400_000
  return {
    activeThisWeek: accounts.data.filter((a) => a.last_sign_in_at && new Date(a.last_sign_in_at).getTime() > weekAgo).length,
    waitlist: waitlist.data.map((w): WaitlistEntry => ({
      email: w.email, source: w.source, joinedAt: w.joined_at, invitedAt: w.invited_at, signedUpAt: w.signed_up_at,
    })),
    accounts: accounts.data.map((a): Account => ({
      id: a.user_id, email: a.email, name: a.name, practice: a.practice, handle: a.handle,
      clients: Number(a.clients), signedUpAt: a.signed_up_at, lastSignInAt: a.last_sign_in_at,
    })),
  }
}
