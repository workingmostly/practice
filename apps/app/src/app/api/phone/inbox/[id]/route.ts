import { archiveItem, deleteItem, markRead } from "@/app/(app)/inbox/actions"
import { getScope } from "@/lib/dal"
import { getInbox } from "@/lib/data/inbox"
import { bodyOf, forPhone, idOf, mustExist, nextSeat, notFound, unknownChange, waysToReach } from "@/lib/phone"

type Ctx = RouteContext<"/api/phone/inbox/[id]">

export const GET = forPhone<Ctx>(async (_, ctx) => {
  const id = await idOf(ctx, "message")
  const [{ open: o }, seat] = await Promise.all([getInbox("all", id), nextSeat()])
  if (!o) throw notFound("message")
  // Someone who's already a client is linked to, not added again, so there's no seat to pay for.
  const { supabase, wsId } = await getScope()
  const email = o.from_email ?? (o.data as Record<string, string> | null)?.email
  const { data: known } = o.client || !email ? { data: null } : await supabase.from("clients").select("id").eq("workspace_id", wsId).eq("email", email).maybeSingle()
  const phone = o.answers.find((a) => /phone|mobile|whatsapp/i.test(a.label))?.value ?? null
  const subject = `Re: ${o.subject ?? "your enquiry"}`
  return {
    id: o.id, kind: o.kind, name: o.from_name || o.from_email || "Someone", email: o.from_email, subject: o.subject, body: o.body, when: o.when,
    unread: !o.read_at, archived: Boolean(o.archived_at), answers: o.answers, client: o.client, known: Boolean(known), seat: known ? { open: true, note: null } : seat,
    reach: waysToReach({ preferred_contact: phone ? "whatsapp" : null, contact_handle: phone, email: o.from_email, phone })
      .map((w) => (w.method === "email" ? { ...w, href: `${w.href}?subject=${encodeURIComponent(subject)}` } : w)),
  }
})

export const PATCH = forPhone<Ctx>(async (req, ctx) => {
  const id = await idOf(ctx, "message")
  const { read, archived } = await bodyOf(req)
  await mustExist("message", id)
  if (typeof archived === "boolean") await archiveItem(id, archived)
  else if (typeof read === "boolean") await markRead(id, read)
  else throw unknownChange()
})

export const DELETE = forPhone<Ctx>(async (_, ctx) => { await deleteItem(await idOf(ctx, "message")) })
