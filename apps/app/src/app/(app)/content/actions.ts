"use server"

import { revalidatePath } from "next/cache"
import { getScope } from "@/lib/dal"
import { previewLink, type LinkPreview } from "@/lib/link-preview"

export async function fetchPreview(url: string): Promise<{ preview?: LinkPreview; error?: string }> {
  await getScope() // signed-in coaches only
  try {
    return { preview: await previewLink(url) }
  } catch (e) {
    return { error: e instanceof Error && e.message.startsWith("Use") ? e.message : "That doesn't look like a web address." }
  }
}

export async function saveContent(input: { id?: string; url: string; title: string; description: string | null; thumbnail_url: string | null; provider: string; kind: "video" | "document" | "link"; tags: string[] }) {
  const title = input.title.trim().slice(0, 200)
  if (!title) return { error: "Give it a title." }
  if (!/^https?:\/\//i.test(input.url)) return { error: "The link should start with https://" }
  const row = {
    url: input.url.slice(0, 2000),
    title,
    description: input.description?.slice(0, 500) || null,
    thumbnail_url: input.thumbnail_url?.startsWith("https://") ? input.thumbnail_url.slice(0, 2000) : null,
    provider: input.provider.slice(0, 40),
    kind: input.kind,
    tags: [...new Set(input.tags.map((t) => t.trim().toLowerCase().slice(0, 30)).filter(Boolean))].slice(0, 10),
  }
  const { supabase, wsId } = await getScope()
  const { error } = input.id
    ? await supabase.from("content_items").update(row).eq("id", input.id).eq("workspace_id", wsId)
    : await supabase.from("content_items").insert({ ...row, workspace_id: wsId })
  if (error) return { error: "Couldn't save it. Please try again." }
  revalidatePath("/content")
  return {}
}

export async function deleteContent(id: string) {
  const { supabase, wsId } = await getScope()
  await supabase.from("content_items").delete().eq("id", id).eq("workspace_id", wsId)
  revalidatePath("/content")
}

export async function shareContent(contentId: string, clientIds: string[]) {
  const { supabase, wsId } = await getScope()
  const ids = clientIds.slice(0, 500)
  if (!ids.length) return
  await supabase.from("content_shares").upsert(ids.map((client_id) => ({ workspace_id: wsId, content_id: contentId, client_id })), { onConflict: "content_id,client_id", ignoreDuplicates: true })
  revalidatePath("/", "layout")
}

export async function unshareContent(contentId: string, clientId: string) {
  const { supabase, wsId } = await getScope()
  await supabase.from("content_shares").delete().eq("workspace_id", wsId).eq("content_id", contentId).eq("client_id", clientId)
  revalidatePath("/", "layout")
}
