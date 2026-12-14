import "server-only"
import { getScope } from "@/lib/dal"
import { formatWhen } from "@/lib/format"
import type { FormField } from "@/lib/profile"

export type InboxFilter = "all" | "unread" | "enquiry" | "message" | "archived"

export async function getInbox(filter: InboxFilter, openId: string | null) {
  const { supabase, wsId, workspace } = await getScope()
  const now = new Date()
  let q = supabase.from("inbox_items")
    .select("id, source, kind, from_name, from_email, subject, body, received_at, read_at, archived_at, client_id, thread_url")
    .eq("workspace_id", wsId).order("received_at", { ascending: false }).limit(200)
  q = filter === "archived" ? q.not("archived_at", "is", null) : q.is("archived_at", null)
  if (filter === "unread") q = q.is("read_at", null)
  if (filter === "enquiry" || filter === "message") q = q.eq("kind", filter)

  const [{ data: items }, { data: open }, { data: form }, { data: integrations }] = await Promise.all([
    q,
    openId ? supabase.from("inbox_items").select("*, clients(id, name)").eq("workspace_id", wsId).eq("id", openId).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("intake_forms").select("fields, published").eq("workspace_id", wsId).maybeSingle(),
    supabase.from("integrations").select("provider, status, settings").eq("workspace_id", wsId),
  ])
  const labels = new Map(((form?.fields as FormField[] | undefined) ?? []).map((f) => [f.id, f.label]))
  return {
    handle: workspace.handle,
    profilePublished: workspace.profile_published,
    formPublished: form?.published ?? false,
    googleConnected: (integrations ?? []).some((i) => i.provider === "google" && i.status === "connected"),
    typeformConnected: (integrations ?? []).some((i) => i.provider === "typeform" && i.status === "connected"),
    items: (items ?? []).map((i) => ({ ...i, when: formatWhen(i.received_at, workspace.timezone, now) })),
    open: open
      ? {
          ...open,
          when: formatWhen(open.received_at, workspace.timezone, now),
          client: open.clients as { id: string; name: string } | null,
          answers: Object.entries((open.data ?? {}) as Record<string, unknown>)
            .filter(([k, v]) => k !== "website" && typeof v === "string" && v)
            .map(([k, v]) => ({ label: labels.get(k) ?? k.replace(/_/g, " "), value: String(v) })),
        }
      : null,
  }
}

export type InboxData = Awaited<ReturnType<typeof getInbox>>
