import { markReminded, setInvoiceStatus } from "@/app/(app)/billing/actions"
import { bodyOf, forPhone, idOf, mustExist, unknownChange } from "@/lib/phone"

/** `status`: paid another way, not paid after all, or called off. `reminded`: a reminder was sent. */
export const PATCH = forPhone<RouteContext<"/api/phone/payments/[id]">>(async (req, ctx) => {
  const id = await idOf(ctx, "payment")
  const { status, reminded } = await bodyOf(req)
  await mustExist("payment", id)
  if (reminded === true) await markReminded(id)
  else if (status === "paid" || status === "open" || status === "void") await setInvoiceStatus(id, status)
  else throw unknownChange()
})
