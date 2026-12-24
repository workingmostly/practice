"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getScope } from "@/lib/dal"
import { MAX_QUESTIONS } from "@/lib/waivers"

const Wording = z.object({
  agreement: z.string().trim().min(1, "Write the agreement clients sign.").max(10000),
  questions: z.array(z.object({ id: z.string().min(1).max(60), text: z.string().trim().min(1).max(300) })).max(MAX_QUESTIONS)
    .refine((qs) => new Set(qs.map((q) => q.id)).size === qs.length, "Something went wrong. Reload the page and try again."),
  draw: z.boolean(),
})

/** The practice's waiver. Saving it the first time is what lets clients sign it. */
export async function saveWaiver(input: z.input<typeof Wording>): Promise<{ error?: string }> {
  const parsed = Wording.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { supabase, wsId, workspace } = await getScope()
  if (workspace.role !== "owner") return { error: "Only the owner can change the waiver." }
  const { draw, ...wording } = parsed.data
  const { error } = await supabase.from("waivers").upsert({ workspace_id: wsId, ...wording, draw_signature: draw }, { onConflict: "workspace_id" })
  if (error) return { error: "Couldn't save. Please try again." }
  revalidatePath("/", "layout")
  return {}
}

/** The coach has talked through what a client flagged. */
export async function markReviewed(id: string): Promise<{ error?: string }> {
  if (!z.uuid().safeParse(id).success) return { error: "Couldn't save. Please try again." }
  const { supabase } = await getScope()
  const { error } = await supabase.rpc("review_waiver", { p_id: id })
  if (error) return { error: "Couldn't save. Please try again." }
  revalidatePath("/", "layout")
  return {}
}
