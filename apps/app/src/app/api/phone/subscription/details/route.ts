import { getScope, getUser } from "@/lib/dal"
import { env } from "@/lib/env"
import { forPhone, PhoneError } from "@/lib/phone"
import { planPortal } from "@/lib/practice-billing"

/** Stripe's own page for the billing address and VAT number. It comes back to a page anyone can see, as they aren't signed in to the website there. */
export const POST = forPhone(async () => {
  const [{ workspace }, user] = await Promise.all([getScope(), getUser()])
  if (workspace.role !== "owner") throw new PhoneError(403, "Only the owner can change billing details.")
  return { url: await planPortal(workspace, user.email, false, `${env.siteUrl}/auth/app/done`) }
})
