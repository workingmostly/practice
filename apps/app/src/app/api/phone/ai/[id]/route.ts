import { forPhone, idOf, PhoneError } from "@/lib/phone"
import { endAiGrant } from "@/lib/phone-ai"

/** Disconnects one. */
export const DELETE = forPhone(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  if (!(await endAiGrant(await idOf(ctx, "app")))) throw new PhoneError(422, "Couldn’t disconnect it. Please try again.")
})
