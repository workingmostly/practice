import { sendFeedback } from "@/components/shell/actions"
import { bodyOf, check, forPhone, newId, unknownChange } from "@/lib/phone"

/** Feedback, or a message to support, as from the menu on the web. `from` says which version of the app it came from. */
export const POST = forPhone(async (req) => {
  const { id, kind, message, from } = await bodyOf(req)
  if ((kind !== "feedback" && kind !== "support") || typeof message !== "string") throw unknownChange()
  check(await sendFeedback(kind, message, typeof from === "string" ? from : "iPhone app", newId(id)))
})
