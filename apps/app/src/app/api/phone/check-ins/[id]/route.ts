import { saveCheckIn } from "@/app/(app)/check-ins/actions"
import { getCheckIn } from "@/lib/data/check-ins"
import { getScope } from "@/lib/dal"
import { bodyOf, forPhone, idOf, mergeNotes, notFound } from "@/lib/phone"

type Ctx = RouteContext<"/api/phone/check-ins/[id]">

export const GET = forPhone<Ctx>(async (_, ctx) => {
  const d = await getCheckIn(await idOf(ctx, "check-in"))
  if (!d) throw notFound("check-in")
  return {
    id: d.checkIn.id, status: d.checkIn.status, notes: d.checkIn.notes ?? "", when: d.when, meetUrl: d.event?.meet_url ?? null,
    client: d.client ? { id: d.client.id, name: d.client.name, avatarUrl: d.client.avatar_url } : null,
    previous: d.previous.map((p) => ({ id: p.id, when: p.when, notes: p.notes })),
  }
})

export const PATCH = forPhone<Ctx>(async (req, ctx) => {
  const id = await idOf(ctx, "check-in")
  const { notes, was, status } = await bodyOf(req)
  const { supabase, wsId } = await getScope()
  const { data: now, error } = await supabase.from("check_ins").select("notes").eq("id", id).eq("workspace_id", wsId).maybeSingle()
  if (error) throw error
  if (!now) throw notFound("check-in")
  await saveCheckIn(id, { ...(typeof notes === "string" ? { notes: mergeNotes(now.notes, was, notes) } : {}), ...(typeof status === "string" ? { status } : {}) })
})
