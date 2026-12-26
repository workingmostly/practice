import { getUser } from "@/lib/dal"
import { bodyOf, forPhone, unknownChange } from "@/lib/phone"
import { createServiceClient } from "@/lib/supabase/server"

const MOST = 10
async function tokenOf(req: Request) {
  const b = await bodyOf(req), token = typeof b.token === "string" ? b.token.toLowerCase() : ""
  if (!/^[0-9a-f]{64,200}$/.test(token)) throw unknownChange()
  return { token, sandbox: b.sandbox === true }
}

/** This iPhone wants notifications. It belongs to whoever signed in on it last, so it never shows someone else's. */
export const POST = forPhone(async (req) => {
  const phone = await tokenOf(req), { id } = await getUser(), db = createServiceClient()
  const { error } = await db.from("phone_devices").upsert({ ...phone, user_id: id, created_at: new Date().toISOString() }, { onConflict: "token" })
  if (error) throw error
  const { data } = await db.from("phone_devices").select("token").eq("user_id", id).order("created_at", { ascending: false })
  const old = (data ?? []).slice(MOST).map((d) => d.token)
  if (old.length) await db.from("phone_devices").delete().in("token", old)
})

/** Signing out. */
export const DELETE = forPhone(async (req) => {
  const { token } = await tokenOf(req), { id } = await getUser()
  await createServiceClient().from("phone_devices").delete().eq("token", token).eq("user_id", id)
})
