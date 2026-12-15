"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { isPlatformAdmin } from "@/lib/data/admin"
import { createClient } from "@/lib/supabase/server"

// The database checks every one of these too; this just gives a clearer message first.
const Email = z.string().trim().toLowerCase().email("Enter a valid email address.")

async function run(fn: "admin_invite" | "admin_uninvite" | "admin_remove_from_waitlist", email: string): Promise<{ error?: string }> {
  const parsed = Email.safeParse(email)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  if (!(await isPlatformAdmin())) return { error: "Only Practice admins can do that." }
  const supabase = await createClient()
  const { error } = await supabase.rpc(fn, { p_email: parsed.data })
  if (error) return { error: "Couldn't save. Please try again." }
  revalidatePath("/admin")
  return {}
}

/** Let an address in, adding it to the waitlist if it isn't there. */
export async function invite(email: string) {
  return run("admin_invite", email)
}

/** Take an invite back. An account that already exists keeps working. */
export async function uninvite(email: string) {
  return run("admin_uninvite", email)
}

/** Take an address off the waitlist. */
export async function removeFromWaitlist(email: string) {
  return run("admin_remove_from_waitlist", email)
}
