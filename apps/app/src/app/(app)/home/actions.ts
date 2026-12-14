"use server"

import { revalidatePath } from "next/cache"
import { getScope } from "@/lib/dal"
import { periodStarts, zonedMidnight } from "@/lib/format"

export async function addTask(title: string, due: string | null, clientId: string | null = null) {
  const text = title.trim().slice(0, 200)
  if (!text) return { error: "Write what needs doing." }
  const { supabase, wsId, workspace } = await getScope()
  const day = due?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const { error } = await supabase.from("tasks").insert({
    workspace_id: wsId,
    title: text,
    client_id: clientId,
    // Due at 9am on that day, in the coach's timezone.
    due_at: day ? new Date(zonedMidnight(+day[1], +day[2], +day[3], workspace.timezone).getTime() + 9 * 3600_000).toISOString() : null,
  })
  if (error) return { error: "Couldn't add the task." }
  revalidatePath("/home")
  return {}
}

export async function completeTask(id: string, done = true) {
  const { supabase, wsId } = await getScope()
  await supabase.from("tasks").update({ done_at: done ? new Date().toISOString() : null }).eq("id", id).eq("workspace_id", wsId)
  revalidatePath("/home")
}

export async function snoozeTask(id: string, until: "tomorrow" | "week") {
  const { supabase, wsId, workspace } = await getScope()
  const p = periodStarts(new Date(), workspace.timezone)
  const at = until === "tomorrow" ? new Date(p.tomorrow.getTime() + 8 * 3600_000) : new Date(p.nextWeek.getTime() + 8 * 3600_000)
  await supabase.from("tasks").update({ snoozed_until: at.toISOString() }).eq("id", id).eq("workspace_id", wsId)
  revalidatePath("/home")
}

export async function deleteTask(id: string) {
  const { supabase, wsId } = await getScope()
  await supabase.from("tasks").delete().eq("id", id).eq("workspace_id", wsId)
  revalidatePath("/home")
}
