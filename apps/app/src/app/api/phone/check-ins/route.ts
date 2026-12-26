import { addCheckIn } from "@/app/(app)/check-ins/actions"
import { getScope } from "@/lib/dal"
import { bodyOf, forPhone, newId, notFound } from "@/lib/phone"

/** One that didn't happen on a call, for its notes. */
export const POST = forPhone(async (req) => {
  const { clientId, id, at } = await bodyOf(req)
  const { supabase, wsId } = await getScope()
  const { data } = await supabase.from("clients").select("id").eq("workspace_id", wsId).eq("id", String(clientId)).maybeSingle()
  if (!data) throw notFound("client")
  const when = new Date(typeof at === "string" ? at : NaN)
  return { id: await addCheckIn(data.id, newId(id), +when <= Date.now() ? when : undefined) }
})
