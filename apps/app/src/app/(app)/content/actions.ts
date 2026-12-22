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

export async function saveContent(input: { id?: string; url: string; title: string; description: string | null; thumbnail_url: string | null; provider: string; kind: "video" | "document" | "link"; tags: string[]; folderId?: string }): Promise<{ error?: string }> {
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
  const { data, error } = await (input.id
    ? supabase.from("content_items").update(row).eq("id", input.id).eq("workspace_id", wsId)
    : supabase.from("content_items").insert({ ...row, workspace_id: wsId })).select("id").maybeSingle()
  if (error || !data) return { error: "Couldn't save it. Please try again." }
  revalidatePath("/content", "layout")
  if (input.folderId && (await addToFolder(input.folderId, [data.id])).error) return { error: "It's in your library, but couldn't be added to the folder." }
  return {}
}

export async function deleteContent(id: string) {
  const { supabase, wsId } = await getScope()
  await supabase.from("content_items").delete().eq("id", id).eq("workspace_id", wsId)
  revalidatePath("/content", "layout")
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

const FAILED = { error: "Couldn't save that. Please try again." }

export async function saveFolder(input: { id?: string; name: string; description: string }): Promise<{ id?: string; error?: string }> {
  const name = input.name.trim().slice(0, 120)
  if (!name) return { error: "Give it a name." }
  const row = { name, description: input.description.trim().slice(0, 500) || null }
  const { supabase, wsId } = await getScope()
  const { data } = await (input.id
    ? supabase.from("content_folders").update(row).eq("id", input.id).eq("workspace_id", wsId)
    : supabase.from("content_folders").insert({ ...row, workspace_id: wsId })).select("id").maybeSingle()
  if (!data) return FAILED
  revalidatePath("/", "layout")
  return { id: data.id }
}

/** Deletes the folder and its client links. The content stays in the library. */
export async function deleteFolder(id: string): Promise<{ error?: string }> {
  const { supabase, wsId } = await getScope()
  const { error } = await supabase.from("content_folders").delete().eq("id", id).eq("workspace_id", wsId)
  if (error) return FAILED
  revalidatePath("/", "layout")
  return {}
}

export async function addToFolder(folderId: string, contentIds: string[]): Promise<{ error?: string }> {
  const { supabase, wsId } = await getScope()
  const { error } = await supabase.from("content_folder_items").upsert(
    contentIds.slice(0, 500).map((content_id) => ({ workspace_id: wsId, folder_id: folderId, content_id })),
    { onConflict: "folder_id,content_id", ignoreDuplicates: true },
  )
  if (error) return FAILED
  revalidatePath("/content", "layout")
  return {}
}

export async function removeFromFolder(folderId: string, contentId: string): Promise<{ error?: string }> {
  const { supabase, wsId } = await getScope()
  const { error } = await supabase.from("content_folder_items").delete().eq("workspace_id", wsId).eq("folder_id", folderId).eq("content_id", contentId)
  if (error) return FAILED
  revalidatePath("/content", "layout")
  return {}
}

/** Gives each client their own link to the folder. Anyone who already has one keeps it. */
export async function shareFolder(folderId: string, clientIds: string[]) {
  const { supabase, wsId } = await getScope()
  const { error } = await supabase.from("content_folder_shares").upsert(
    clientIds.slice(0, 500).map((client_id) => ({ workspace_id: wsId, folder_id: folderId, client_id })),
    { onConflict: "folder_id,client_id", ignoreDuplicates: true },
  )
  if (error) throw new Error("Couldn't share the folder")
  revalidatePath("/", "layout")
}

/** Their link stops working straight away. */
export async function unshareFolder(folderId: string, clientId: string) {
  const { supabase, wsId } = await getScope()
  const { error } = await supabase.from("content_folder_shares").delete().eq("workspace_id", wsId).eq("folder_id", folderId).eq("client_id", clientId)
  if (error) throw new Error("Couldn't stop sharing the folder")
  revalidatePath("/", "layout")
}
