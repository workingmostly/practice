"use server"

import { revalidatePath } from "next/cache"
import { getScope } from "@/lib/dal"
import { NUTRITION_APPS, TRAINING_APPS } from "@/lib/clients"

const KNOWN = new Set<string>([...TRAINING_APPS, ...NUTRITION_APPS].map((a) => a.value).filter((v) => v !== "other" && v !== "none"))

/** Turns an app the practice works with on or off. */
export async function setPracticeApp(app: string, on: boolean): Promise<{ error?: string }> {
  if (!KNOWN.has(app)) return { error: "That app isn't one Practice knows." }
  const { supabase, wsId, workspace } = await getScope()
  if (workspace.role !== "owner") return { error: "Only the practice owner can change this." }
  const { data } = await supabase.from("workspaces").select("apps").eq("id", wsId).single()
  const current = new Set(data?.apps ?? [])
  if (on) current.add(app)
  else current.delete(app)
  const { error } = await supabase.from("workspaces").update({ apps: [...current].filter((a) => KNOWN.has(a)) }).eq("id", wsId)
  if (error) return { error: "Couldn't save that. Try again." }
  revalidatePath("/apps")
  return {}
}
