import "server-only"
import { getScope } from "@/lib/dal"
import type { ContentLink } from "@/lib/content"
import type { ContactDetails } from "@/lib/clients"
import { env } from "@/lib/env"

const ITEM = "id, url, title, description, thumbnail_url, provider, kind, tags" as const
const PERSON = "id, name, avatar_url, preferred_contact, contact_handle, email, phone" as const

/** Someone content is shared with, and the link to send them. */
export type SharedPerson = ContactDetails & { id: string; name: string; avatar_url: string | null; link: string }

type Scope = Awaited<ReturnType<typeof getScope>>
const clientOptions = ({ supabase, wsId }: Scope) =>
  supabase.from("clients").select("id, name").eq("workspace_id", wsId).in("status", ["active", "paused", "lead"]).order("name")

const asItem = <T extends { kind: string }>(i: T) => ({ ...i, kind: i.kind as ContentLink["kind"] })

export async function getLibrary() {
  const scope = await getScope()
  const { supabase, wsId } = scope
  const [{ data: items }, { data: folders }, { data: clients }] = await Promise.all([
    supabase.from("content_items").select(`${ITEM}, content_shares(clients(id, name))`).eq("workspace_id", wsId).order("created_at", { ascending: false }),
    supabase.from("content_folders").select("id, name, content_folder_items(content_id), content_folder_shares(client_id)").eq("workspace_id", wsId).order("name"),
    clientOptions(scope),
  ])
  return {
    items: (items ?? []).map(({ content_shares, ...i }) => ({ ...asItem(i), sharedWith: content_shares.flatMap((s) => s.clients ?? []) })),
    folders: (folders ?? []).map((f) => ({ id: f.id, name: f.name, count: f.content_folder_items.length, clients: f.content_folder_shares.length })),
    clients: clients ?? [],
  }
}

export async function getContentItem(id: string) {
  const scope = await getScope()
  const { supabase, wsId } = scope
  const [{ data }, { data: inFolders }, { data: folders }, { data: clients }] = await Promise.all([
    supabase.from("content_items").select(`${ITEM}, content_shares(shared_at, clients(${PERSON}))`)
      .eq("workspace_id", wsId).eq("id", id).order("shared_at", { referencedTable: "content_shares" }).maybeSingle(),
    supabase.from("content_folder_items").select("folder_id").eq("workspace_id", wsId).eq("content_id", id),
    supabase.from("content_folders").select("id, name").eq("workspace_id", wsId).order("name"),
    clientOptions(scope),
  ])
  if (!data) return null
  const { content_shares, ...item } = data
  return {
    item: asItem(item),
    // A single item is only a link, so everyone gets the same one.
    sharedWith: content_shares.flatMap((s): SharedPerson[] => (s.clients ? [{ ...s.clients, link: item.url }] : [])),
    inFolders: (inFolders ?? []).map((f) => f.folder_id),
    folders: folders ?? [],
    clients: clients ?? [],
  }
}

export async function getFolder(id: string) {
  const scope = await getScope()
  const { supabase, wsId } = scope
  const [{ data }, { data: library }, { data: clients }] = await Promise.all([
    supabase.from("content_folders")
      .select(`id, name, description, content_folder_items(added_at, content_items(${ITEM})), content_folder_shares(shared_at, share_token, clients(${PERSON}))`)
      .eq("workspace_id", wsId).eq("id", id)
      .order("added_at", { referencedTable: "content_folder_items" }).order("shared_at", { referencedTable: "content_folder_shares" }).maybeSingle(),
    supabase.from("content_items").select("id, title").eq("workspace_id", wsId).order("created_at", { ascending: false }),
    clientOptions(scope),
  ])
  if (!data) return null
  return {
    folder: { id: data.id, name: data.name, description: data.description },
    items: data.content_folder_items.flatMap((i) => (i.content_items ? [asItem(i.content_items)] : [])),
    sharedWith: data.content_folder_shares.flatMap((s): SharedPerson[] => (s.clients ? [{ ...s.clients, link: `${env.siteUrl}/f/${s.share_token}` }] : [])),
    library: library ?? [],
    clients: clients ?? [],
  }
}
