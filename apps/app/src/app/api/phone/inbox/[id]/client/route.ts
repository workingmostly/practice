import { convertToClient } from "@/app/(app)/inbox/actions"
import { check, forPhone, idOf } from "@/lib/phone"

/** Makes the person who enquired a client. */
export const POST = forPhone<RouteContext<"/api/phone/inbox/[id]/client">>(async (_, ctx) => {
  const { clientId } = check(await convertToClient(await idOf(ctx, "message")))
  return { id: clientId }
})
